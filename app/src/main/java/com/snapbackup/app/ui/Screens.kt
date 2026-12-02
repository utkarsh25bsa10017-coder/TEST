package com.snapbackup.app.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.text.format.Formatter
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.snapbackup.app.BackupBus
import com.snapbackup.app.MainViewModel
import com.snapbackup.app.Phase
import com.snapbackup.app.Progress
import com.snapbackup.app.R
import com.snapbackup.app.drive.DriveAuth

private const val SNAP_DATA_URL = "https://accounts.snapchat.com/accounts/downloadmydata"

private fun open(ctx: Context, intent: Intent) = runCatching {
    ctx.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

private fun openUrl(ctx: Context, url: String) = open(ctx, Intent(Intent.ACTION_VIEW, Uri.parse(url)))

// =========================================================== home ========

@Composable
fun HomeScreen(vm: MainViewModel, onConnectDrive: () -> Unit, onStart: () -> Unit) {
    val ctx = LocalContext.current
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) {
        if (it.isNotEmpty()) vm.addFiles(it)
    }
    val haveFiles = vm.files.isNotEmpty()

    Column(
        Modifier
            .fillMaxSize()
            .systemBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Header()

        StepCard(1, "Get your data from Snapchat", done = haveFiles) {
            Muted(
                "In Snapchat open Settings → My Data. Tick “Export your Memories” and " +
                    "“Export Chat Media”, pick “All time”, and submit. Snapchat emails you a " +
                    "download link — it can take a few hours."
            )
            Spacer(Modifier.height(12.dp))
            OutlinedButton(onClick = { openUrl(ctx, SNAP_DATA_URL) }, shape = RoundedCornerShape(14.dp)) {
                Text("Open Snapchat's My Data page", color = Palette.Violet)
            }
        }

        StepCard(2, "Choose the export ZIP files", done = haveFiles) {
            Muted("Download every ZIP from Snapchat's email (big exports come in several parts) and select them all.")
            Spacer(Modifier.height(10.dp))
            vm.files.forEach { f ->
                Row(
                    Modifier
                        .fillMaxWidth()
                        .padding(vertical = 4.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(Palette.CardHi)
                        .padding(start = 14.dp, top = 4.dp, bottom = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(f.name, color = Palette.Text, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        if (f.size > 0) Muted(Formatter.formatShortFileSize(ctx, f.size), size = 12)
                    }
                    IconButton(onClick = { vm.removeFile(f) }) {
                        Icon(Icons.Default.Close, "Remove", tint = Palette.Muted)
                    }
                }
            }
            Spacer(Modifier.height(6.dp))
            Button(
                onClick = {
                    picker.launch(arrayOf("application/zip", "application/x-zip-compressed", "application/octet-stream"))
                },
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Palette.Violet),
            ) {
                Icon(Icons.Default.Add, null)
                Spacer(Modifier.width(6.dp))
                Text(if (haveFiles) "Add more files" else "Pick ZIP files")
            }
        }

        StepCard(3, "Back up to Google Drive", done = !vm.uploadToDrive || vm.driveConnected) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Also upload to Google Drive", color = Palette.Text, fontSize = 15.sp)
                    Muted("Into a “Snap Backup” folder", size = 12)
                }
                Switch(
                    checked = vm.uploadToDrive, onCheckedChange = vm::setUpload,
                    colors = SwitchDefaults.colors(checkedTrackColor = Palette.Violet),
                )
            }
            Expandable(vm.uploadToDrive) {
                Column {
                    Spacer(Modifier.height(12.dp))
                    if (vm.driveConnected) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.CheckCircle, null, tint = Palette.Green)
                            Spacer(Modifier.width(8.dp))
                            Column(Modifier.weight(1f)) {
                                Text("Drive connected", color = Palette.Text, fontSize = 14.sp)
                                vm.driveEmail?.let { Muted(it, size = 12) }
                            }
                            TextButton(onClick = vm::disconnectDrive) { Text("Disconnect", color = Palette.Muted) }
                        }
                    } else {
                        Button(
                            onClick = onConnectDrive, enabled = !vm.connecting,
                            shape = RoundedCornerShape(14.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = Palette.Bg1),
                        ) {
                            if (vm.connecting) {
                                CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp, color = Palette.Bg1)
                            } else {
                                Text("G", fontWeight = FontWeight.Black, color = Palette.VioletDeep)
                            }
                            Spacer(Modifier.width(10.dp))
                            Text("Connect Google Drive", fontWeight = FontWeight.SemiBold)
                        }
                    }
                    vm.driveError?.let {
                        Spacer(Modifier.height(10.dp))
                        Notice(Icons.Default.Warning, it, Palette.Red)
                    }
                    Spacer(Modifier.height(8.dp))
                    Muted("The app can only see files it creates in your Drive — nothing else.", size = 12)
                }
            }
        }

        Spacer(Modifier.height(4.dp))
        GlowButton("Start backup", Icons.Default.PlayArrow, enabled = vm.canStart, onClick = onStart)
        val hint = when {
            !haveFiles -> "Pick your export ZIP files to start."
            vm.uploadToDrive && !vm.driveConnected -> "Connect Google Drive, or switch upload off to save only to this phone."
            else -> "Saved to your gallery under Pictures/Snap Backup and Movies/Snap Backup."
        }
        Muted(hint, Modifier.fillMaxWidth(), size = 13)
        Row(Modifier.fillMaxWidth().padding(top = 6.dp, bottom = 12.dp), horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.Lock, null, tint = Palette.Muted, modifier = Modifier.size(14.dp))
            Spacer(Modifier.width(6.dp))
            Muted("Your snaps only go to your phone and your own Drive.", size = 12)
        }
    }

    if (vm.driveSetupHelp) DriveSetupDialog(onDismiss = { vm.driveSetupHelp = false })
}

@Composable
private fun Header() {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 8.dp, bottom = 4.dp)) {
        Box(
            Modifier.size(52.dp).clip(RoundedCornerShape(16.dp)).background(Palette.accent),
            contentAlignment = Alignment.Center,
        ) {
            Icon(painterResource(R.drawable.ic_stat_backup), null, tint = Color.White, modifier = Modifier.size(30.dp))
        }
        Spacer(Modifier.width(14.dp))
        Column {
            Text("Snap Backup", color = Palette.Text, fontSize = 26.sp, fontWeight = FontWeight.Bold)
            Muted("Keep your Memories & chat snaps forever", size = 14)
        }
    }
}

@Composable
private fun DriveSetupDialog(onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    val sha1 = remember { DriveAuth.signingSha1(ctx) }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Palette.Card,
        title = { Text("Google Drive setup needed", color = Palette.Text) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                Muted(
                    "Google only lets registered apps upload to Drive. One-time setup (5 min):\n\n" +
                        "1. console.cloud.google.com → create a project → enable “Google Drive API”.\n" +
                        "2. OAuth consent screen → External → add your Gmail as a test user.\n" +
                        "3. Credentials → Create OAuth client ID → Android, with:"
                )
                Spacer(Modifier.height(8.dp))
                Text("Package: ${ctx.packageName}", color = Palette.Text, fontFamily = FontFamily.Monospace, fontSize = 12.sp)
                Text("SHA-1: $sha1", color = Palette.Text, fontFamily = FontFamily.Monospace, fontSize = 12.sp)
                Spacer(Modifier.height(8.dp))
                Muted("Then tap Connect again. Meanwhile you can switch Drive off and save to the phone only.")
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("OK") } },
        dismissButton = {
            TextButton(onClick = {
                ctx.getSystemService(ClipboardManager::class.java)
                    .setPrimaryClip(ClipData.newPlainText("SHA-1", sha1))
            }) { Text("Copy SHA-1") }
        },
    )
}

// ======================================================= progress ========

@Composable
fun ProgressScreen(p: Progress, onStop: () -> Unit) {
    Column(
        Modifier
            .fillMaxSize()
            .systemBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        val title = when (p.phase) {
            Phase.CONNECTING -> "Getting ready…"
            Phase.SCANNING -> "Reading your export…"
            else -> "Backing up your snaps…"
        }
        Text(title, color = Palette.Text, fontSize = 22.sp, fontWeight = FontWeight.Bold)

        ProgressRing(p.fraction, 230.dp, indeterminate = p.phase == Phase.CONNECTING) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    "${(p.fraction * 100).toInt()}%", color = Palette.Text,
                    fontSize = 46.sp, fontWeight = FontWeight.Black,
                )
                if (p.phase == Phase.WORKING) Muted("%,d of %,d".format(p.processed, p.totalItems), size = 13)
            }
        }

        Text(
            p.current.ifEmpty { " " }, color = Palette.Muted, fontSize = 13.sp,
            maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth(),
        )

        StatGrid(stats(p))

        if (p.log.isNotEmpty()) {
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color.Black.copy(alpha = 0.25f))
                    .padding(12.dp),
            ) {
                p.log.takeLast(5).forEach {
                    Text(
                        it, color = if (it.startsWith("✗")) Palette.Red else Palette.Muted,
                        fontSize = 12.sp, fontFamily = FontFamily.Monospace, maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }

        OutlinedButton(onClick = onStop, shape = RoundedCornerShape(14.dp)) {
            Icon(Icons.Default.Close, null, tint = Palette.Red)
            Spacer(Modifier.width(6.dp))
            Text("Stop", color = Palette.Red)
        }
        Muted(
            "You can leave the app — the backup keeps running in the background. " +
                "If you stop, tapping Start again picks up where it left off.",
            Modifier.fillMaxWidth(), size = 12,
        )
    }
}

private fun stats(p: Progress) = buildList {
    add(Triple("Memories saved", p.memoriesSaved, Palette.Violet))
    add(Triple("Chat snaps saved", p.chatsSaved, Palette.Sky))
    if (p.uploadEnabled) add(Triple("Uploaded to Drive", p.uploaded, Palette.Green))
    add(Triple("Already backed up", p.alreadyHad, Palette.Amber))
    add(Triple("Failed", p.failed, Palette.Red))
}

// =========================================================== done ========

@Composable
fun DoneScreen(p: Progress, onAgain: () -> Unit, onHome: () -> Unit) {
    val ctx = LocalContext.current
    var appear by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { appear = true }
    val pop by animateFloatAsState(
        if (appear) 1f else 0.3f, spring(dampingRatio = Spring.DampingRatioMediumBouncy), label = "pop",
    )
    val good = p.phase == Phase.DONE && p.failed == 0
    val (badgeColor, badgeIcon) = when {
        p.phase == Phase.ERROR -> Palette.Red to Icons.Default.Close
        good -> Palette.Green to Icons.Default.Check
        else -> Palette.Amber to Icons.Default.Warning
    }
    val title = when (p.phase) {
        Phase.ERROR -> "Backup didn't finish"
        Phase.CANCELLED -> "Backup stopped"
        else -> if (good) "All done!" else "Done, with a few misses"
    }
    val subtitle = when (p.phase) {
        Phase.ERROR -> p.error ?: "Something went wrong."
        Phase.CANCELLED -> "Everything saved so far is kept. Start again to continue."
        else -> buildString {
            append("%,d new files on your phone".format(p.memoriesSaved + p.chatsSaved))
            if (p.uploadEnabled) append(" and %,d uploaded to Drive".format(p.uploaded))
            append(".")
        }
    }

    Column(
        Modifier
            .fillMaxSize()
            .systemBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Box(
            Modifier.size(120.dp).scale(pop).clip(CircleShape).background(badgeColor.copy(alpha = 0.18f)),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                Modifier.size(84.dp).clip(CircleShape).background(badgeColor),
                contentAlignment = Alignment.Center,
            ) { Icon(badgeIcon, null, tint = Palette.Bg1, modifier = Modifier.size(48.dp)) }
        }
        Text(title, color = Palette.Text, fontSize = 26.sp, fontWeight = FontWeight.Bold)
        Text(subtitle, color = Palette.Muted, fontSize = 15.sp, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())

        if (p.phase != Phase.ERROR) StatGrid(stats(p))

        if (p.linksExpired) Notice(
            Icons.Default.Info,
            "Some Snapchat download links have expired (they only last about a week). " +
                "Request a fresh export, pick the new ZIP files, and start again — " +
                "everything already saved will be skipped.",
            Palette.Amber,
        )

        if (p.failures.isNotEmpty()) {
            var open by rememberSaveable { mutableStateOf(false) }
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(Palette.Card)
                    .clickable { open = !open }
                    .padding(14.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("%,d items failed".format(p.failed), color = Palette.Text, modifier = Modifier.weight(1f))
                    Icon(if (open) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown, null, tint = Palette.Muted)
                }
                Expandable(open) {
                    Column(Modifier.padding(top = 8.dp)) {
                        p.failures.take(100).forEach {
                            Text(it, color = Palette.Muted, fontSize = 12.sp, fontFamily = FontFamily.Monospace,
                                modifier = Modifier.padding(vertical = 2.dp))
                        }
                    }
                }
            }
        }

        if (p.phase != Phase.DONE || p.failed > 0) {
            GlowButton(
                if (p.phase == Phase.CANCELLED) "Continue backup" else "Try again",
                Icons.Default.Refresh, enabled = true, onClick = onAgain,
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedButton(
                onClick = {
                    open(ctx, Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_GALLERY))
                },
                modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp),
            ) { Text("Open gallery", color = Palette.Text) }
            if (p.uploadEnabled) OutlinedButton(
                onClick = { openUrl(ctx, "https://drive.google.com/drive/my-drive") },
                modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp),
            ) { Text("Open Drive", color = Palette.Text) }
        }
        TextButton(onClick = onHome) { Text("Back to start", color = Palette.Violet) }
    }
}

@Composable
fun App(vm: MainViewModel, onConnectDrive: () -> Unit, onStart: () -> Unit, onStop: () -> Unit) {
    val p by BackupBus.state.collectAsState()
    val screen = when {
        p.running -> 1
        p.phase == Phase.IDLE -> 0
        else -> 2
    }
    Box(Modifier.fillMaxSize().background(Palette.background)) {
        AnimatedContent(
            targetState = screen,
            transitionSpec = {
                (fadeIn(tween(350)) + slideInVertically { it / 10 }) togetherWith fadeOut(tween(200))
            },
            label = "screen",
        ) { s ->
            when (s) {
                0 -> HomeScreen(vm, onConnectDrive, onStart)
                1 -> ProgressScreen(p, onStop)
                else -> DoneScreen(p, onAgain = onStart, onHome = { BackupBus.clear() })
            }
        }
    }
}

