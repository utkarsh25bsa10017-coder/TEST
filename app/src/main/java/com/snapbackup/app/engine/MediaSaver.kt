package com.snapbackup.app.engine

import android.content.ContentValues
import android.content.Context
import android.os.Environment
import android.provider.MediaStore
import java.io.BufferedInputStream
import java.io.IOException
import java.io.InputStream

/** Writes media into the shared gallery (Pictures/ and Movies/ "Snap Backup"). */
class MediaSaver(context: Context) {
    private val cr = context.contentResolver

    fun save(
        input: InputStream, category: String, baseName: String,
        fallbackExt: String, date: Long?,
    ): Ledger.SavedFile {
        val bis = input as? BufferedInputStream ?: BufferedInputStream(input, 64 * 1024)
        bis.mark(64)
        val head = ByteArray(12)
        var n = 0
        while (n < head.size) {
            val r = bis.read(head, n, head.size - n)
            if (r < 0) break
            n += r
        }
        bis.reset()

        val ext = sniff(head, n) ?: fallbackExt.lowercase().ifEmpty { ".bin" }
        val mime = mimeOf(ext)
        val name = baseName + ext
        val (collection, dir) = when {
            mime.startsWith("image/") -> MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY) to
                "${Environment.DIRECTORY_PICTURES}/Snap Backup/$category"
            mime.startsWith("video/") -> MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY) to
                "${Environment.DIRECTORY_MOVIES}/Snap Backup/$category"
            else -> MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY) to
                "${Environment.DIRECTORY_DOWNLOADS}/Snap Backup/$category"
        }
        val values = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, name)
            put(MediaStore.MediaColumns.MIME_TYPE, mime)
            put(MediaStore.MediaColumns.RELATIVE_PATH, dir)
            put(MediaStore.MediaColumns.IS_PENDING, 1)
            if (date != null && date > 0 && (mime.startsWith("image/") || mime.startsWith("video/"))) {
                put(MediaStore.MediaColumns.DATE_TAKEN, date)
            }
        }
        val uri = cr.insert(collection, values) ?: throw IOException("Couldn't create $name in gallery")
        try {
            (cr.openOutputStream(uri) ?: throw IOException("Couldn't write $name")).use { out ->
                bis.copyTo(out, 64 * 1024)
            }
            cr.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
        } catch (e: Exception) {
            runCatching { cr.delete(uri, null, null) }
            throw e
        }
        return Ledger.SavedFile(uri.toString(), name, mime, category, date ?: 0)
    }

    companion object {
        val MEDIA_EXTS = setOf(".jpg", ".jpeg", ".png", ".webp", ".heic", ".mp4", ".mov")

        fun sniff(b: ByteArray, n: Int): String? {
            fun at(i: Int, vararg v: Int) = n >= i + v.size && v.indices.all { b[i + it].toInt() and 0xFF == v[it] }
            return when {
                at(0, 0xFF, 0xD8, 0xFF) -> ".jpg"
                at(0, 0x89, 0x50, 0x4E, 0x47) -> ".png"
                at(0, 0x50, 0x4B, 0x03, 0x04) -> ".zip"
                at(4, 0x66, 0x74, 0x79, 0x70) -> if (at(8, 0x71, 0x74)) ".mov" else ".mp4"
                at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50) -> ".webp"
                else -> null
            }
        }

        fun mimeOf(ext: String) = when (ext) {
            ".jpg", ".jpeg" -> "image/jpeg"
            ".png" -> "image/png"
            ".webp" -> "image/webp"
            ".heic" -> "image/heic"
            ".mp4" -> "video/mp4"
            ".mov" -> "video/quicktime"
            else -> "application/octet-stream"
        }
    }
}
