package com.leroistore.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val LeroiBg = Color(0xFF0B0F1A)
val LeroiSurface = Color(0xFF12192B)
val LeroiOrange = Color(0xFFFF8A00)
val LeroiAmber = Color(0xFFFF9500)
val LeroiBlue = Color(0xFF38BDF8)
val LeroiTextPrimary = Color(0xFFF4F6FA)
val LeroiTextSecondary = Color(0xFF94A3B8)

private val LeroiDarkColorScheme = darkColorScheme(
    primary = LeroiOrange,
    onPrimary = LeroiBg,
    secondary = LeroiBlue,
    onSecondary = LeroiBg,
    background = LeroiBg,
    onBackground = LeroiTextPrimary,
    surface = LeroiSurface,
    onSurface = LeroiTextPrimary,
    error = Color(0xFFEF4444),
    onError = LeroiTextPrimary,
)

@Composable
fun LeroiStoreTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = LeroiDarkColorScheme,
        content = content,
    )
}
