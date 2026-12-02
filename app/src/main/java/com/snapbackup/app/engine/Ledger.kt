package com.snapbackup.app.engine

import java.io.File

/**
 * Append-only record of what's already been saved / uploaded, so a re-run
 * (after a crash, a stop, or with Drive switched on later) skips finished work.
 *
 *   F <key> <uri> <name> <mime> <category> <date>   a file saved for an item
 *   S <key>                                          item fully saved
 *   U <uri>                                          file uploaded to Drive
 */
class Ledger(private val file: File) {

    data class SavedFile(
        val uri: String, val name: String, val mime: String,
        val category: String, val date: Long,
    )

    private val saved = HashSet<String>()
    private val files = HashMap<String, MutableList<SavedFile>>()
    private val uploaded = HashSet<String>()

    init {
        if (file.exists()) file.forEachLine { line ->
            val p = line.split('\t')
            when (p.getOrNull(0)) {
                "F" -> if (p.size >= 7) files.getOrPut(p[1]) { mutableListOf() } +=
                    SavedFile(p[2], p[3], p[4], p[5], p[6].toLongOrNull() ?: 0)
                "S" -> if (p.size >= 2) saved += p[1]
                "U" -> if (p.size >= 2) uploaded += p[1]
            }
        }
    }

    @Synchronized fun isSaved(key: String) = key in saved
    @Synchronized fun files(key: String): List<SavedFile> = files[key]?.toList().orEmpty()
    @Synchronized fun isUploaded(uri: String) = uri in uploaded

    @Synchronized fun recordSaved(key: String, list: List<SavedFile>) {
        val sb = StringBuilder()
        for (f in list) {
            sb.append("F\t$key\t${f.uri}\t${clean(f.name)}\t${f.mime}\t${f.category}\t${f.date}\n")
        }
        sb.append("S\t$key\n")
        file.appendText(sb.toString())
        files.getOrPut(key) { mutableListOf() } += list
        saved += key
    }

    @Synchronized fun recordUploaded(uri: String) {
        file.appendText("U\t$uri\n")
        uploaded += uri
    }

    private fun clean(s: String) = s.replace('\t', ' ').replace('\n', ' ')
}
