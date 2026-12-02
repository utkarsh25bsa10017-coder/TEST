package com.snapbackup.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.snapbackup.app.engine.BackupEngine
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/** Runs the backup in the foreground so it survives leaving the app. */
class BackupService : Service() {

    companion object {
        private const val ACTION_START = "start"
        private const val ACTION_STOP = "stop"
        private const val EXTRA_URIS = "uris"
        private const val EXTRA_UPLOAD = "upload"
        private const val CHANNEL = "backup"
        private const val ID_RUNNING = 1
        private const val ID_DONE = 2

        fun start(ctx: Context, uris: List<Uri>, upload: Boolean) {
            val i = Intent(ctx, BackupService::class.java)
                .setAction(ACTION_START)
                .putParcelableArrayListExtra(EXTRA_URIS, ArrayList(uris))
                .putExtra(EXTRA_UPLOAD, upload)
            ContextCompat.startForegroundService(ctx, i)
        }

        fun stop(ctx: Context) {
            ctx.startService(Intent(ctx, BackupService::class.java).setAction(ACTION_STOP))
        }
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var job: Job? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private val nm by lazy { getSystemService(NotificationManager::class.java) }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                job?.cancel()
                if (job == null) stopSelf()
            }
            ACTION_START -> {
                if (job?.isActive == true) return START_NOT_STICKY
                @Suppress("DEPRECATION")
                val uris = intent.getParcelableArrayListExtra<Uri>(EXTRA_URIS).orEmpty()
                val upload = intent.getBooleanExtra(EXTRA_UPLOAD, false)
                begin(uris, upload)
            }
            else -> stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun begin(uris: List<Uri>, upload: Boolean) {
        createChannel()
        nm.cancel(ID_DONE)
        startForeground(ID_RUNNING, buildRunning(BackupBus.state.value), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        wakeLock = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "SnapBackup:run")
            .apply { acquire(6 * 60 * 60 * 1000L) }

        val run = scope.launch {
            try {
                BackupEngine(applicationContext, uris, upload).run()
            } catch (e: CancellationException) {
                BackupBus.update { it.copy(phase = Phase.CANCELLED, current = "") }
            } catch (e: Throwable) {
                BackupBus.update { it.copy(phase = Phase.ERROR, error = e.message ?: e.toString(), current = "") }
            }
        }
        job = run
        val ticker = scope.launch {
            while (isActive) {
                nm.notify(ID_RUNNING, buildRunning(BackupBus.state.value))
                delay(1000)
            }
        }
        run.invokeOnCompletion {
            ticker.cancel()
            finish()
        }
    }

    private fun finish() {
        wakeLock?.let { if (it.isHeld) it.release() }
        stopForeground(STOP_FOREGROUND_REMOVE)
        val p = BackupBus.state.value
        val title = when (p.phase) {
            Phase.DONE -> "Backup complete"
            Phase.CANCELLED -> "Backup stopped"
            else -> "Backup didn't finish"
        }
        val text = when (p.phase) {
            Phase.ERROR -> p.error ?: "Something went wrong"
            else -> buildString {
                append("${p.memoriesSaved + p.chatsSaved} saved")
                if (p.uploadEnabled) append(" · ${p.uploaded} uploaded")
                if (p.failed > 0) append(" · ${p.failed} failed")
            }
        }
        nm.notify(ID_DONE, base().setContentTitle(title).setContentText(text).setAutoCancel(true).build())
        job = null
        stopSelf()
    }

    override fun onDestroy() {
        scope.cancel()
        wakeLock?.let { if (it.isHeld) it.release() }
        super.onDestroy()
    }

    private fun createChannel() {
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL, "Backup progress", NotificationManager.IMPORTANCE_LOW)
        )
    }

    private fun base(): NotificationCompat.Builder {
        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE,
        )
        return NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_backup)
            .setContentIntent(open)
            .setOnlyAlertOnce(true)
    }

    private fun buildRunning(p: Progress): Notification {
        val stop = PendingIntent.getService(
            this, 1, Intent(this, BackupService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_IMMUTABLE,
        )
        val title = when (p.phase) {
            Phase.SCANNING -> "Reading your Snapchat export…"
            Phase.WORKING -> "Backing up ${p.processed} of ${p.totalItems}"
            else -> "Starting backup…"
        }
        return base()
            .setContentTitle(title)
            .setContentText(p.current)
            .setProgress(1000, (p.fraction * 1000).toInt(), p.phase == Phase.CONNECTING)
            .setOngoing(true)
            .addAction(0, "Stop", stop)
            .build()
    }
}
