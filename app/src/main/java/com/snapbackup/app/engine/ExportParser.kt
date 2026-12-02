package com.snapbackup.app.engine

import android.net.Uri
import android.text.Html
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

/** One Memory listed in memories_history.json / .html. */
data class MemoryEntry(
    val date: Long?,          // epoch millis, UTC
    val type: String,
    val location: String,
    val link: String,         // "Download Link"
    val direct: String,       // "Media Download Url" (newer exports)
    val getMode: Boolean,     // old HTML exports flag links that need a GET
    val id: String,
)

object ExportParser {

    fun parseDate(s: String?): Long? {
        val t = s?.trim()?.removeSuffix("UTC")?.trim() ?: return null
        for (p in listOf("yyyy-MM-dd HH:mm:ss", "yyyy-MM-dd'T'HH:mm:ss", "yyyy-MM-dd")) {
            try {
                val f = SimpleDateFormat(p, Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
                return f.parse(t)?.time
            } catch (_: Exception) {
            }
        }
        return null
    }

    fun idOf(link: String): String {
        runCatching {
            val u = Uri.parse(link)
            for (k in listOf("mid", "sid", "uid")) {
                val v = u.getQueryParameter(k)?.replace(Regex("[^A-Za-z0-9-]"), "")
                if (!v.isNullOrEmpty()) return v
            }
        }
        return Integer.toHexString(link.hashCode()) + link.length
    }

    fun fromJson(text: String): List<MemoryEntry> {
        val root = JSONObject(text)
        val arr = root.optJSONArray("Saved Media") ?: root.optJSONArray("saved_media") ?: return emptyList()
        val out = ArrayList<MemoryEntry>(arr.length())
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val link = o.optString("Download Link")
            val direct = o.optString("Media Download Url")
            if (link.isEmpty() && direct.isEmpty()) continue
            out += MemoryEntry(
                date = parseDate(o.optString("Date")),
                type = o.optString("Media Type"),
                location = o.optString("Location"),
                link = link, direct = direct, getMode = false,
                id = idOf(link.ifEmpty { direct }),
            )
        }
        return out
    }

    private val rowRe = Regex("<tr>(.*?)</tr>", setOf(RegexOption.DOT_MATCHES_ALL, RegexOption.IGNORE_CASE))
    private val cellRe = Regex("<td[^>]*>(.*?)</td>", setOf(RegexOption.DOT_MATCHES_ALL, RegexOption.IGNORE_CASE))
    private val linkRe = Regex("downloadMemories\\('([^']+)'\\s*,\\s*this\\s*(?:,\\s*(true|false))?")
    private val tagRe = Regex("<[^>]+>")

    fun fromHtml(text: String): List<MemoryEntry> = rowRe.findAll(text).mapNotNull { row ->
        val body = row.groupValues[1]
        val m = linkRe.find(body) ?: return@mapNotNull null
        val cells = cellRe.findAll(body).map { it.groupValues[1].replace(tagRe, "").trim() }.toList()
        val link = Html.fromHtml(m.groupValues[1], Html.FROM_HTML_MODE_LEGACY).toString()
        MemoryEntry(
            date = parseDate(cells.getOrNull(0)),
            type = cells.getOrNull(1).orEmpty(),
            location = cells.getOrNull(2).orEmpty(),
            link = link, direct = "", getMode = m.groupValues[2] == "true",
            id = idOf(link),
        )
    }.toList()
}
