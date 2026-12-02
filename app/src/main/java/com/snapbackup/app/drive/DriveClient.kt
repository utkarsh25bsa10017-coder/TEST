package com.snapbackup.app.drive

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import com.google.android.gms.auth.GoogleAuthUtil
import com.snapbackup.app.engine.HttpStatusException
import com.snapbackup.app.engine.Ledger
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

/** Minimal Google Drive v3 client: folders + resumable uploads. */
class DriveClient(private val ctx: Context) {
    private var token: String? = null
    private val folders = HashMap<String, String>()

    @Synchronized private fun token(): String = token ?: DriveAuth.silentToken(ctx).also { token = it }

    @Synchronized private fun invalidate(old: String) {
        if (token == old) {
            runCatching { GoogleAuthUtil.clearToken(ctx, old) }
            token = null
        }
    }

    /** Runs [block] with a token, refreshing it once on 401. */
    private fun <T> authed(block: (String) -> T): T {
        val t = token()
        return try {
            block(t)
        } catch (e: HttpStatusException) {
            if (e.code != 401) throw e
            invalidate(t)
            block(token())
        }
    }

    fun warmUp() {
        token()
    }

    /** Snap Backup/<category>/<year>, created on first use. */
    @Synchronized fun folderFor(category: String, date: Long): String {
        val year = if (date > 0) Calendar.getInstance().apply { timeInMillis = date }.get(Calendar.YEAR).toString() else "Undated"
        var parent = "root"
        var path = ""
        for (name in listOf("Snap Backup", category, year)) {
            path += "/$name"
            parent = folders[path] ?: findOrCreateFolder(name, parent).also { folders[path] = it }
        }
        return parent
    }

    private fun findOrCreateFolder(name: String, parent: String): String = authed { t ->
        val q = "name = '${name.replace("'", "\\'")}' and mimeType = 'application/vnd.google-apps.folder' " +
            "and '$parent' in parents and trashed = false"
        val found = request(t, "GET",
            "https://www.googleapis.com/drive/v3/files?fields=files(id)&q=" + URLEncoder.encode(q, "UTF-8"))
        val files = JSONObject(found).optJSONArray("files")
        if (files != null && files.length() > 0) return@authed files.getJSONObject(0).getString("id")
        val body = JSONObject()
            .put("name", name)
            .put("mimeType", "application/vnd.google-apps.folder")
            .put("parents", JSONArray().put(parent))
        JSONObject(request(t, "POST", "https://www.googleapis.com/drive/v3/files?fields=id", body.toString()))
            .getString("id")
    }

    fun upload(file: Ledger.SavedFile) {
        val parent = folderFor(file.category, file.date)
        val uri = Uri.parse(file.uri)
        val size = sizeOf(uri)
        val meta = JSONObject().put("name", file.name).put("parents", JSONArray().put(parent))
        if (file.date > 0) {
            val iso = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
                .apply { timeZone = TimeZone.getTimeZone("UTC") }.format(file.date)
            meta.put("createdTime", iso).put("modifiedTime", iso)
        }
        authed { t ->
            // 1) start a resumable session
            val c = connect("POST", "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable", t)
            c.setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            c.setRequestProperty("X-Upload-Content-Type", file.mime)
            c.setRequestProperty("X-Upload-Content-Length", size.toString())
            c.doOutput = true
            c.outputStream.use { it.write(meta.toString().toByteArray()) }
            val session = try {
                ensureOk(c)
                c.getHeaderField("Location") ?: throw IOException("Drive gave no upload URL")
            } finally {
                c.disconnect()
            }
            // 2) send the bytes
            val put = connect("PUT", session, null)
            put.setRequestProperty("Content-Type", file.mime)
            put.setFixedLengthStreamingMode(size)
            put.doOutput = true
            try {
                val input = ctx.contentResolver.openInputStream(uri)
                    ?: throw IOException("${file.name} is no longer on the phone")
                input.use { inp -> put.outputStream.use { inp.copyTo(it, 64 * 1024) } }
                ensureOk(put)
            } finally {
                put.disconnect()
            }
        }
    }

    private fun sizeOf(uri: Uri): Long {
        ctx.contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use { c ->
            if (c.moveToFirst() && !c.isNull(0)) return c.getLong(0)
        }
        ctx.contentResolver.openAssetFileDescriptor(uri, "r")?.use { return it.length }
        throw IOException("Couldn't read file size")
    }

    private fun connect(method: String, url: String, token: String?) =
        (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 30_000
            readTimeout = 180_000
            if (token != null) setRequestProperty("Authorization", "Bearer $token")
        }

    private fun ensureOk(c: HttpURLConnection) {
        val code = c.responseCode
        if (code !in 200..299) {
            val err = runCatching { c.errorStream?.bufferedReader()?.readText() }.getOrNull().orEmpty()
            val reason = runCatching {
                JSONObject(err).getJSONObject("error").optString("message")
            }.getOrNull().orEmpty()
            throw HttpStatusException(code, "Drive HTTP $code ${reason.take(120)}".trim())
        }
    }

    private fun request(token: String, method: String, url: String, body: String? = null): String {
        val c = connect(method, url, token)
        try {
            if (body != null) {
                c.setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                c.doOutput = true
                c.outputStream.use { it.write(body.toByteArray()) }
            }
            ensureOk(c)
            return c.inputStream.bufferedReader().use { it.readText() }
        } finally {
            c.disconnect()
        }
    }
}
