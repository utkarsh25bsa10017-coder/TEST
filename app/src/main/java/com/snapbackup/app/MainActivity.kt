package com.snapbackup.app

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.core.content.ContextCompat
import com.google.android.gms.auth.api.identity.Identity
import com.snapbackup.app.drive.DriveAuth
import com.snapbackup.app.ui.App
import com.snapbackup.app.ui.SnapBackupTheme

class MainActivity : ComponentActivity() {
    private val vm: MainViewModel by viewModels()
    private lateinit var authLauncher: ActivityResultLauncher<IntentSenderRequest>
    private lateinit var notifLauncher: ActivityResultLauncher<String>

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        authLauncher = registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { res ->
            if (res.resultCode == RESULT_OK) {
                try {
                    val r = Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(res.data)
                    vm.onDriveAuthorized(r.accessToken)
                } catch (e: Exception) {
                    vm.onDriveFailed(e)
                }
            } else {
                vm.onDriveFailed(Exception("Google sign-in was cancelled."))
            }
        }
        // Start whether or not notifications are allowed; they only show progress.
        notifLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { launchBackup() }

        setContent {
            SnapBackupTheme {
                App(
                    vm = vm,
                    onConnectDrive = ::connectDrive,
                    onStart = ::startBackup,
                    onStop = { BackupService.stop(this) },
                )
            }
        }
    }

    private fun connectDrive() {
        vm.connecting = true
        vm.driveError = null
        Identity.getAuthorizationClient(this).authorize(DriveAuth.request())
            .addOnSuccessListener { r ->
                val pi = r.pendingIntent
                if (r.hasResolution() && pi != null) {
                    authLauncher.launch(IntentSenderRequest.Builder(pi.intentSender).build())
                } else {
                    vm.onDriveAuthorized(r.accessToken)
                }
            }
            .addOnFailureListener { vm.onDriveFailed(it) }
    }

    private fun startBackup() {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            launchBackup()
        }
    }

    private fun launchBackup() {
        if (vm.files.isEmpty()) return
        val upload = vm.uploadToDrive && vm.driveConnected
        BackupBus.reset(upload) // switch to the progress screen right away
        try {
            BackupService.start(this, vm.files.map { it.uri }, upload)
        } catch (e: Exception) {
            BackupBus.update { it.copy(phase = Phase.ERROR, error = "Couldn't start the backup: ${e.message}") }
        }
    }
}
