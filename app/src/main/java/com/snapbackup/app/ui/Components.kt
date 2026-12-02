package com.snapbackup.app.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** A numbered step with a checkmark once it's complete. */
@Composable
fun StepCard(
    number: Int,
    title: String,
    done: Boolean,
    active: Boolean = true,
    content: @Composable ColumnScope.() -> Unit,
) {
    val border by animateColorAsState(
        if (done) Palette.Green.copy(alpha = 0.45f) else if (active) Palette.Violet.copy(alpha = 0.35f)
        else Color.White.copy(alpha = 0.06f), label = "border",
    )
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(22.dp))
            .background(Palette.Card)
            .border(1.dp, border, RoundedCornerShape(22.dp))
            .padding(18.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            val bg by animateColorAsState(if (done) Palette.Green else Palette.Violet, label = "dot")
            Box(
                Modifier.size(30.dp).clip(CircleShape).background(bg),
                contentAlignment = Alignment.Center,
            ) {
                if (done) Icon(Icons.Default.Check, null, tint = Palette.Bg1, modifier = Modifier.size(18.dp))
                else Text("$number", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
            }
            Spacer(Modifier.width(12.dp))
            Text(title, color = Palette.Text, fontWeight = FontWeight.SemiBold, fontSize = 17.sp)
        }
        Spacer(Modifier.height(12.dp))
        content()
    }
}

/** Big pill button with a gradient and a soft breathing glow when enabled. */
@Composable
fun GlowButton(
    text: String,
    icon: ImageVector?,
    enabled: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val pulse = rememberInfiniteTransition(label = "pulse")
    val glow by pulse.animateFloat(
        0.25f, 0.6f, infiniteRepeatable(tween(1400), RepeatMode.Reverse), label = "glow",
    )
    val press by animateFloatAsState(if (enabled) 1f else 0.97f, label = "scale")
    Box(
        modifier
            .fillMaxWidth()
            .scale(press)
            .height(60.dp)
            .clip(RoundedCornerShape(30.dp))
            .background(
                if (enabled) Palette.accent
                else Brush.linearGradient(listOf(Palette.CardHi, Palette.CardHi))
            )
            .border(
                2.dp,
                if (enabled) Palette.Violet.copy(alpha = glow) else Color.Transparent,
                RoundedCornerShape(30.dp),
            )
            .clickable(enabled = enabled, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            if (icon != null) {
                Icon(icon, null, tint = if (enabled) Color.White else Palette.Muted)
                Spacer(Modifier.width(8.dp))
            }
            Text(
                text, color = if (enabled) Color.White else Palette.Muted,
                fontWeight = FontWeight.Bold, fontSize = 17.sp,
            )
        }
    }
}

/** Animated progress ring with a sweeping gradient and a spinning highlight. */
@Composable
fun ProgressRing(
    fraction: Float,
    size: Dp,
    indeterminate: Boolean,
    center: @Composable () -> Unit,
) {
    val animated by animateFloatAsState(fraction, tween(700), label = "ring")
    val spin = rememberInfiniteTransition(label = "spin")
    val angle by spin.animateFloat(0f, 360f, infiniteRepeatable(tween(1600)), label = "angle")
    Box(Modifier.size(size), contentAlignment = Alignment.Center) {
        Canvas(Modifier.size(size)) {
            val stroke = 16.dp.toPx()
            val inset = stroke / 2
            val arcSize = Size(this.size.width - stroke, this.size.height - stroke)
            drawArc(
                color = Color.White.copy(alpha = 0.07f), startAngle = 0f, sweepAngle = 360f,
                useCenter = false, topLeft = Offset(inset, inset), size = arcSize,
                style = Stroke(stroke),
            )
            val brush = Brush.sweepGradient(listOf(Palette.Sky, Palette.Violet, Palette.Amber, Palette.Sky))
            if (indeterminate) {
                rotate(angle) {
                    drawArc(brush, -90f, 90f, false, Offset(inset, inset), arcSize, style = Stroke(stroke, cap = StrokeCap.Round))
                }
            } else {
                rotate(-90f) {
                    drawArc(brush, 0f, 360f * animated.coerceIn(0.005f, 1f), false,
                        Offset(inset, inset), arcSize, style = Stroke(stroke, cap = StrokeCap.Round))
                }
            }
        }
        center()
    }
}

@Composable
fun StatTile(label: String, value: Int, color: Color, modifier: Modifier = Modifier) {
    val shown by animateIntAsState(value, tween(500), label = "count")
    Column(
        modifier
            .clip(RoundedCornerShape(18.dp))
            .background(Palette.Card)
            .padding(horizontal = 14.dp, vertical = 12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(8.dp).clip(CircleShape).background(color))
            Spacer(Modifier.width(6.dp))
            Text(label, color = Palette.Muted, fontSize = 12.sp, maxLines = 1)
        }
        Spacer(Modifier.height(4.dp))
        Text("%,d".format(shown), color = Palette.Text, fontSize = 24.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun StatGrid(items: List<Triple<String, Int, Color>>) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        items.chunked(2).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                row.forEach { (l, v, c) -> StatTile(l, v, c, Modifier.weight(1f)) }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
}

@Composable
fun Notice(icon: ImageVector, text: String, color: Color) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(color.copy(alpha = 0.12f))
            .border(1.dp, color.copy(alpha = 0.35f), RoundedCornerShape(16.dp))
            .padding(14.dp),
        verticalAlignment = Alignment.Top,
    ) {
        Icon(icon, null, tint = color, modifier = Modifier.size(20.dp))
        Spacer(Modifier.width(10.dp))
        Text(text, color = Palette.Text, fontSize = 14.sp, lineHeight = 19.sp)
    }
}

@Composable
fun Expandable(visible: Boolean, content: @Composable () -> Unit) {
    AnimatedVisibility(
        visible,
        enter = fadeIn() + expandVertically(),
        exit = fadeOut() + shrinkVertically(),
    ) { content() }
}

@Composable
fun Muted(text: String, modifier: Modifier = Modifier, size: Int = 14) {
    Text(text, modifier = modifier, color = Palette.Muted, fontSize = size.sp, lineHeight = (size + 5).sp)
}
