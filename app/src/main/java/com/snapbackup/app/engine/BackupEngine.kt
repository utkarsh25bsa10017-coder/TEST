package com.snapbackup.app.engine

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import com.snapbackup.app.BackupBus
import com.snapbackup.app.Phase
import com.snapbackup.app.drive.DriveAuthException
import com.snapbackup.app.drive.DriveClient
import com.snapbackup.app.engine.MediaSaver.Companion.MEDIA_EXTS
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import java.io.BufferedInputStream
import java.io.File
import java.io.FilterInputStream
import java.io.IOException
import java.io.InputStream
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone
import java.util.zip.ZipFile
import java.util.zip.ZipInputStream
import kotlin.coroutines.coroutineContext

class NothingFoundException : IOException(
    "No Memories or chat media found in these files. When requesting your data from " +
        "Snapchat, tick \"Export your Memories\" and \"Export Chat Media\"."
)

/**
 * 1. Reads each export ZIP once: copies bundled media (memories/, chat_media/)
 *    into the gallery and collects the Memories download list.
 * 2. Downloads each listed Memory and saves it, then uploads everything new
 *    to Google Drive (if enabled). Everything done is recorded in a ledger.
 */
class BackupEngine(
    private val ctx: Context,
    private val uris: List<Uri>,
    private val uploadEnabled: Boolean,
) {
    private data class WorkItem(val key: String, val category: String, val entry: MemoryEntry?)

    private val cr = ctx.contentResolver
    private val ledger = Ledger(File(ctx.filesDir, "ledger.tsv"))
    private val saver = MediaSaver(ctx)
    private val drive = if (uploadEnabled) DriveClient(ctx) else null
    private val nameFmt = SimpleDateFormat("yyyy-MM-dd_HH-mm-ss", Locale.US)

    suspend fun run() = withContext(Dispatchers.IO) {
        BackupBus.reset(uploadEnabled)

        if (drive != null) {
            BackupBus.update { it.copy(current = "Connecting to Google Drive…") }
            drive.warmUp()
            BackupBus.log("Connected to Google Drive")
        }

        // ---- 1. read the exports
        BackupBus.update { it.copy(phase = Phase.SCANNING) }
        val sizes = uris.map { sizeOf(it) }
        val totalBytes = sizes.sum().coerceAtLeast(1)
        var bytesBefore = 0L
        val items = mutableListOf<WorkItem>()
        val entries = LinkedHashMap<String, MemoryEntry>()
        for ((i, uri) in uris.withIndex()) {
            scan(uri, items, entries) { read ->
                BackupBus.update { it.copy(scanFraction = ((bytesBefore + read).toFloat() / totalBytes).coerceIn(0f, 1f)) }
            }
            bytesBefore += sizes[i]
        }
        entries.values.forEach { items += WorkItem("link:${it.id}", "Memories", it) }
        if (items.isEmpty()) throw NothingFoundException()
        BackupBus.log("Found ${entries.size} Memories to download and ${items.size - entries.size} files in the export")

        // ---- 2. download + upload
        BackupBus.update { it.copy(phase = Phase.WORKING, totalItems = items.size) }
        val gate = Semaphore(3)
        coroutineScope {
            for (item in items) launch { gate.withPermit { process(item) } }
        }
        writeFailureLog()
        BackupBus.update { it.copy(phase = Phase.DONE, current = "") }
    }

    // ------------------------------------------------------------- scan ---

    private suspend fun scan(
        uri: Uri, items: MutableList<WorkItem>, entries: MutableMap<String, MemoryEntry>,
        onBytes: (Long) -> Unit,
    ) {
        val name = displayName(uri)
        BackupBus.update { it.copy(current = "Reading $name") }
        BackupBus.log("Reading $name")
        val raw = cr.openInputStream(uri) ?: throw IOException("Couldn't open $name")
        val counting = CountingStream(raw)
        ZipInputStream(BufferedInputStream(counting, 256 * 1024)).use { zip ->
            var lastReport = 0L
            while (true) {
                coroutineContext.ensureActive()
                val e = zip.nextEntry ?: break
                if (e.isDirectory) continue
                val path = e.name
                val fname = path.substringAfterLast('/')
                when {
                    fname.equals("memories_history.json", true) ->
                        ExportParser.fromJson(zip.readBytes().decodeToString()).forEach { entries.putIfAbsent(it.id, it) }
                    fname.equals("memories_history.html", true) ->
                        ExportParser.fromHtml(zip.readBytes().decodeToString()).forEach { entries.putIfAbsent(it.id, it) }
                    else -> bundledCategory(path)?.let { cat ->
                        if (copyBundled(zip, path, fname, cat)) items += WorkItem("file:$path", cat, null)
                    }
                }
                if (counting.count - lastReport > 256 * 1024) {
                    lastReport = counting.count
                    onBytes(counting.count)
                }
            }
        }
        onBytes(counting.count)
    }

    private fun bundledCategory(path: String): String? {
        val dirs = path.split('/').dropLast(1).map { it.lowercase() }
        val fname = path.substringAfterLast('/')
        val ext = if ('.' in fname) "." + fname.substringAfterLast('.').lowercase() else ""
        if (ext.isNotEmpty() && ext !in MEDIA_EXTS) return null
        return when {
            dirs.any { "chat_media" in it } -> "Chats"
            dirs.any { "memories" in it } -> "Memories"
            else -> null
        }
    }

    /** Returns false if the file couldn't be saved (counted as a failure). */
    private fun copyBundled(zip: InputStream, path: String, fname: String, cat: String): Boolean {
        val key = "file:$path"
        if (ledger.isSaved(key)) {
            BackupBus.update { it.copy(alreadyHad = it.alreadyHad + 1) }
            return true
        }
        val base = if ('.' in fname) fname.substringBeforeLast('.') else fname
        val ext = if ('.' in fname) "." + fname.substringAfterLast('.') else ""
        val date = Regex("^(\\d{4}-\\d{2}-\\d{2})").find(fname)?.let { ExportParser.parseDate(it.value) }
        return try {
            BackupBus.update { it.copy(current = "Saving $fname") }
            val f = saver.save(zip, cat, base, ext, date)
            ledger.recordSaved(key, listOf(f))
            BackupBus.update {
                if (cat == "Chats") it.copy(chatsSaved = it.chatsSaved + 1)
                else it.copy(memoriesSaved = it.memoriesSaved + 1)
            }
            true
        } catch (e: Exception) {
            BackupBus.fail("$fname: ${e.message}")
            false
        }
    }

    // ---------------------------------------------------------- process ---

    private suspend fun process(item: WorkItem) {
        coroutineContext.ensureActive()
        try {
            val entry = item.entry
            if (entry != null) {
                if (ledger.isSaved(item.key)) {
                    BackupBus.update { it.copy(alreadyHad = it.alreadyHad + 1) }
                } else {
                    downloadAndSave(item.key, entry)
                    BackupBus.update { it.copy(memoriesSaved = it.memoriesSaved + 1) }
                }
            }
            if (drive != null) {
                for (f in ledger.files(item.key)) {
                    if (ledger.isUploaded(f.uri)) continue
                    BackupBus.update { it.copy(current = "Uploading ${f.name}") }
                    retrying { drive.upload(f) }
                    ledger.recordUploaded(f.uri)
                    BackupBus.update { it.copy(uploaded = it.uploaded + 1) }
                }
            }
        } catch (e: DriveAuthException) {
            throw e // stop the whole run: every upload would fail
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            if (e is DownloadException && e.expired) BackupBus.update { it.copy(linksExpired = true) }
            BackupBus.fail("${label(item)}: ${e.message}")
        } finally {
            BackupBus.update { it.copy(processed = it.processed + 1) }
        }
    }

    private suspend fun downloadAndSave(key: String, e: MemoryEntry) {
        val base = (e.date?.let { nameFmt.format(it) } ?: "undated") + "_" + e.id.take(8)
        BackupBus.update { it.copy(current = "Downloading $base") }
        val tmp = File.createTempFile("snap", ".tmp", ctx.cacheDir)
        try {
            retrying { Fetcher.download(e, tmp) }
            val head = ByteArray(12)
            val n = tmp.inputStream().use { it.read(head) }
            val saved = mutableListOf<Ledger.SavedFile>()
            if (MediaSaver.sniff(head, n) == ".zip") {
                // Snaps with stickers/text come as main media + overlay PNG.
                ZipFile(tmp).use { z ->
                    for (ze in z.entries()) {
                        if (ze.isDirectory) continue
                        val tag = if ("overlay" in ze.name.lowercase()) "overlay" else "main"
                        val ext = if ('.' in ze.name) "." + ze.name.substringAfterLast('.') else ""
                        z.getInputStream(ze).use { saved += saver.save(it, "Memories", "${base}_$tag", ext, e.date) }
                    }
                }
            } else {
                tmp.inputStream().use { saved += saver.save(it, "Memories", base, "", e.date) }
            }
            ledger.recordSaved(key, saved)
        } finally {
            tmp.delete()
        }
    }

    /** Up to 3 tries with backoff; expired links and auth problems fail fast. */
    private suspend fun <T> retrying(block: () -> T): T {
        var last: Exception? = null
        repeat(3) { attempt ->
            coroutineContext.ensureActive()
            try {
                return block()
            } catch (e: DownloadException) {
                if (e.expired) throw e
                last = e
            } catch (e: DriveAuthException) {
                throw e
            } catch (e: HttpStatusException) {
                if (e.code in 400..499 && e.code != 403 && e.code != 408 && e.code != 429) throw e
                last = e
            } catch (e: IOException) {
                last = e
            }
            delay(1500L shl attempt)
        }
        throw last!!
    }

    // ---------------------------------------------------------- helpers ---

    private fun label(item: WorkItem): String = item.entry?.let { e ->
        val d = e.date?.let { SimpleDateFormat("d MMM yyyy", Locale.getDefault()).format(it) } ?: "undated"
        "${e.type.ifEmpty { "Memory" }} from $d"
    } ?: item.key.removePrefix("file:").substringAfterLast('/')

    private fun writeFailureLog() {
        val failures = BackupBus.state.value.failures
        val f = File(ctx.filesDir, "failed.txt")
        if (failures.isEmpty()) f.delete() else f.writeText(failures.joinToString("\n"))
    }

    private fun displayName(uri: Uri): String =
        cr.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
            if (it.moveToFirst()) it.getString(0) else null
        } ?: uri.lastPathSegment ?: "export"

    private fun sizeOf(uri: Uri): Long = runCatching {
        cr.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use {
            if (it.moveToFirst() && !it.isNull(0)) it.getLong(0) else 0L
        } ?: 0L
    }.getOrDefault(0L)

    private class CountingStream(inner: InputStream) : FilterInputStream(inner) {
        @Volatile var count = 0L
        override fun read(): Int = super.read().also { if (it >= 0) count++ }
        override fun read(b: ByteArray, off: Int, len: Int): Int =
            super.read(b, off, len).also { if (it > 0) count += it }
        override fun skip(n: Long): Long = super.skip(n).also { count += it }
    }

}
