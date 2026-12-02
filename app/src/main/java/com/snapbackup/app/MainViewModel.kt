package com.snapbackup.app

import android.app.Application
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.snapbackup.app.drive.DriveAuth
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class PickedFile(val uri: Uri, val name: String, val size: Long)

class MainViewModel(app: Application) : AndroidViewModel(app) {
    private val prefs = app.getSharedPreferences("settings", 0)

    val files = mutableStateListOf<PickedFile>()
    var uploadToDrive by mutableStateOf(prefs.getBoolean("upload", true))
        private set
    var driveEmail by mutableStateOf(prefs.getString("driveEmail", null))
        private set
    var driveConnected by mutableStateOf(prefs.getBoolean("driveConnected", false))
        private set
    var connecting by mutableStateOf(false)
    var driveError by mutableStateOf<String?>(null)
    var driveSetupHelp by mutableStateOf(false)

    init {
        // Restore previously chosen exports we still have access to.
        val granted = app.contentResolver.persistedUriPermissions.map { it.uri }.toSet()
        prefs.getStringSet("files", emptySet())!!.map(Uri::parse).filter { it in granted }
            .forEach { describe(it)?.let(files::add) }
    }

    fun addFiles(uris: List<Uri>) {
        val cr = getApplication<Application>().contentResolver
        for (u in uris) {
            if (files.any { it.uri == u }) continue
            runCatching { cr.takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION) }
            describe(u)?.let(files::add)
        }
        saveFiles()
    }

    fun removeFile(f: PickedFile) {
        files.remove(f)
        runCatching {
            getApplication<Application>().contentResolver
                .releasePersistableUriPermission(f.uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        saveFiles()
    }

    fun setUpload(on: Boolean) {
        uploadToDrive = on
        prefs.edit().putBoolean("upload", on).apply()
    }

    fun onDriveAuthorized(token: String?) {
        connecting = false
        driveConnected = true
        driveError = null
        prefs.edit().putBoolean("driveConnected", true).apply()
        if (token != null) viewModelScope.launch {
            val email = withContext(Dispatchers.IO) { DriveAuth.fetchEmail(token) }
            if (email != null) {
                driveEmail = email
                prefs.edit().putString("driveEmail", email).apply()
            }
        }
    }

    fun onDriveFailed(e: Throwable) {
        connecting = false
        driveSetupHelp = DriveAuth.isSetupError(e)
        driveError = DriveAuth.friendlyError(e)
    }

    fun disconnectDrive() {
        driveConnected = false
        driveEmail = null
        prefs.edit().remove("driveConnected").remove("driveEmail").apply()
    }

    val canStart get() = files.isNotEmpty() && (!uploadToDrive || driveConnected)

    private fun saveFiles() {
        prefs.edit().putStringSet("files", files.map { it.uri.toString() }.toSet()).apply()
    }

    private fun describe(uri: Uri): PickedFile? = runCatching {
        getApplication<Application>().contentResolver.query(
            uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null,
        )?.use { c ->
            if (!c.moveToFirst()) return null
            PickedFile(uri, c.getString(0) ?: "export.zip", if (c.isNull(1)) 0 else c.getLong(1))
        }
    }.getOrNull()
}
