package com.snapbackup.app.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

object Palette {
    val Bg1 = Color(0xFF0F1020)
    val Bg2 = Color(0xFF1C1745)
    val Card = Color(0xFF1D1A3A)
    val CardHi = Color(0xFF282452)
    val Violet = Color(0xFF8B7CFF)
    val VioletDeep = Color(0xFF5B4BE0)
    val Amber = Color(0xFFFFC857)
    val Green = Color(0xFF4ADE80)
    val Red = Color(0xFFFF6B6B)
    val Sky = Color(0xFF5CC8FF)
    val Text = Color(0xFFF4F2FF)
    val Muted = Color(0xFFADA9CC)

    val background = Brush.verticalGradient(listOf(Bg2, Bg1, Bg1))
    val accent = Brush.linearGradient(listOf(Violet, VioletDeep))
}

@Composable
fun SnapBackupTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Palette.Violet,
            onPrimary = Color.White,
            secondary = Palette.Amber,
            background = Palette.Bg1,
            surface = Palette.Card,
            onSurface = Palette.Text,
            onBackground = Palette.Text,
            surfaceVariant = Palette.CardHi,
            onSurfaceVariant = Palette.Muted,
            error = Palette.Red,
        ),
        content = content,
    )
}
