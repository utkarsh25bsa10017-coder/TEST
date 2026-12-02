package com.snapbackup.app.engine

import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

class HttpStatusException(val code: Int, msg: String) : IOException(msg)

class DownloadException(msg: String, val expired: Boolean) : IOException(msg)

/** Downloads one Memory, trying every link style Snapchat exports have used. */
object Fetcher {
    private const val UA = "Mozilla/5.0 (Linux; Android) SnapBackup/1.0"

    fun download(entry: MemoryEntry, dest: File) {
        val errors = mutableListOf<String>()
        val codes = mutableListOf<Int>()

        fun attempt(label: String, block: () -> Unit): Boolean = try {
            block(); true
        } catch (e: IOException) {
            if (e is HttpStatusException) codes += e.code
            errors += "$label: ${e.message}"
            false
        }

        if (entry.direct.isNotEmpty() && attempt("direct") { get(entry.direct, dest) }) return

        if (entry.link.isNotEmpty()) {
            val viaGet = { get(entry.link, dest, mapOf("X-Snap-Route-Tag" to "mem-dmd")) }
            val viaPost = {
                val base = entry.link.substringBefore('?')
                val query = entry.link.substringAfter('?', "")
                val cdn = post(base, query).trim()
                if (!cdn.startsWith("http")) throw IOException("unexpected reply from Snapchat")
                get(cdn, dest)
            }
            val order = if (entry.getMode) listOf("get" to viaGet, "post" to viaPost)
            else listOf("post" to viaPost, "get" to viaGet)
            for ((label, fn) in order) if (attempt(label, fn)) return
        }

        throw DownloadException(
            errors.joinToString("; ").ifEmpty { "no download link" },
            expired = codes.any { it == 403 || it == 410 },
        )
    }

    private fun open(url: String, method: String, headers: Map<String, String>): HttpURLConnection =
        (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 30_000
            readTimeout = 120_000
            instanceFollowRedirects = true
            setRequestProperty("User-Agent", UA)
            headers.forEach { (k, v) -> setRequestProperty(k, v) }
        }

    private fun check(c: HttpURLConnection) {
        val code = c.responseCode
        if (code !in 200..299) {
            c.disconnect()
            throw HttpStatusException(code, "HTTP $code")
        }
    }

    private fun get(url: String, dest: File, headers: Map<String, String> = emptyMap()) {
        val c = open(url, "GET", headers)
        try {
            check(c)
            c.inputStream.use { inp -> dest.outputStream().use { inp.copyTo(it, 64 * 1024) } }
            if (dest.length() == 0L) throw IOException("empty file")
        } finally {
            c.disconnect()
        }
    }

    private fun post(url: String, body: String): String {
        val c = open(url, "POST", mapOf("Content-Type" to "application/x-www-form-urlencoded"))
        try {
            c.doOutput = true
            c.outputStream.use { it.write(body.toByteArray()) }
            check(c)
            return c.inputStream.bufferedReader().use { it.readText() }
        } finally {
            c.disconnect()
        }
    }
}
