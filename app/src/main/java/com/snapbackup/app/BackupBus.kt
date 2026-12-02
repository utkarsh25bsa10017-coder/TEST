package com.snapbackup.app

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update

enum class Phase { IDLE, CONNECTING, SCANNING, WORKING, DONE, CANCELLED, ERROR }

data class Progress(
    val phase: Phase = Phase.IDLE,
    val scanFraction: Float = 0f,
    val totalItems: Int = 0,
    val processed: Int = 0,
    val memoriesSaved: Int = 0,
    val chatsSaved: Int = 0,
    val alreadyHad: Int = 0,
    val uploaded: Int = 0,
    val failed: Int = 0,
    val uploadEnabled: Boolean = false,
    val linksExpired: Boolean = false,
    val current: String = "",
    val log: List<String> = emptyList(),
    val failures: List<String> = emptyList(),
    val error: String? = null,
) {
    val running get() = phase == Phase.CONNECTING || phase == Phase.SCANNING || phase == Phase.WORKING

    /** 0..1 for the progress ring: reading the export is the first 20%. */
    val fraction: Float
        get() = when (phase) {
            Phase.IDLE, Phase.CONNECTING -> 0f
            Phase.SCANNING -> 0.2f * scanFraction
            Phase.WORKING -> 0.2f + 0.8f * (if (totalItems == 0) 1f else processed.toFloat() / totalItems)
            else -> 1f
        }
}

/** Shared state between the background service and the UI. */
object BackupBus {
    private val _state = MutableStateFlow(Progress())
    val state: StateFlow<Progress> = _state

    fun update(f: (Progress) -> Progress) = _state.update(f)

    fun reset(uploadEnabled: Boolean) {
        _state.value = Progress(phase = Phase.CONNECTING, uploadEnabled = uploadEnabled)
    }

    fun clear() {
        if (!_state.value.running) _state.value = Progress()
    }

    fun log(msg: String) = _state.update { it.copy(log = (it.log + msg).takeLast(60)) }

    fun fail(msg: String) = _state.update {
        it.copy(failed = it.failed + 1, failures = (it.failures + msg).takeLast(300),
            log = (it.log + "✗ $msg").takeLast(60))
    }
}
