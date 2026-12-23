package com.roaddeck.aaos.data

import android.graphics.Color
import kotlin.math.pow

data class AccentOption(
    val id: String,
    val label: String,
    val colorHex: String,
    val onAccentHex: String,
    val isDefault: Boolean = false
) {
    val colorInt: Int get() = Color.parseColor(colorHex)
    val onAccentInt: Int get() = Color.parseColor(onAccentHex)
}

object AccentPalette {
    const val DEFAULT_ID = "icon-blue"
    const val DEFAULT_HEX = "#018AFD"
    const val CUSTOM_ID = "custom"

    val options: List<AccentOption> = listOf(
        AccentOption(id = "icon-blue", label = "Icon Blue", colorHex = "#018AFD", onAccentHex = "#FFFFFF", isDefault = true),
        AccentOption(id = "amber", label = "Amber", colorHex = "#E8922D", onAccentHex = "#11151B"),
        AccentOption(id = "emerald", label = "Emerald", colorHex = "#10B981", onAccentHex = "#11151B"),
        AccentOption(id = "coral", label = "Coral", colorHex = "#F97352", onAccentHex = "#11151B"),
        AccentOption(id = "violet", label = "Violet", colorHex = "#8B7AF5", onAccentHex = "#FFFFFF"),
        AccentOption(id = "ice", label = "Slate Ice", colorHex = "#64A3B8", onAccentHex = "#11151B")
    )

    fun byId(id: String?): AccentOption =
        options.firstOrNull { it.id == id } ?: options.first()

    fun resolve(id: String?, customHex: String?): AccentOption {
        if (id == CUSTOM_ID && !customHex.isNullOrBlank()) {
            val normalized = normalizeHex(customHex)
            if (normalized != null) {
                val lum = relativeLuminance(Color.parseColor(normalized))
                val onAccent = if (lum > 0.36) "#11151B" else "#FFFFFF"
                return AccentOption(CUSTOM_ID, "Custom", normalized, onAccent)
            }
        }
        return byId(id)
    }

    fun normalizeHex(raw: String): String? {
        val cleaned = raw.trim().removePrefix("#").uppercase()
        val expanded = if (cleaned.length == 3 && cleaned.all { it.isHexDigit() }) {
            cleaned.map { "$it$it" }.joinToString("")
        } else {
            cleaned
        }
        return if (expanded.length == 6 && expanded.all { it.isHexDigit() }) {
            "#$expanded"
        } else {
            null
        }
    }

    fun softColor(colorInt: Int, alpha: Int = 36): Int =
        Color.argb(alpha, Color.red(colorInt), Color.green(colorInt), Color.blue(colorInt))

    fun borderColor(colorInt: Int, alpha: Int = 92): Int =
        Color.argb(alpha, Color.red(colorInt), Color.green(colorInt), Color.blue(colorInt))

    fun readableInk(colorInt: Int, isNightMode: Boolean): Int {
        val lum = relativeLuminance(colorInt)
        return when {
            !isNightMode && lum > 0.25 -> mixColor(colorInt, Color.BLACK, 0.30f)
            isNightMode && lum < 0.35 -> mixColor(colorInt, Color.WHITE, 0.28f)
            else -> colorInt
        }
    }

    private fun relativeLuminance(colorInt: Int): Double {
        fun linear(channel: Int): Double {
            val s = channel / 255.0
            return if (s <= 0.03928) s / 12.92 else ((s + 0.055) / 1.055).pow(2.4)
        }
        return 0.2126 * linear(Color.red(colorInt)) +
            0.7152 * linear(Color.green(colorInt)) +
            0.0722 * linear(Color.blue(colorInt))
    }

    private fun mixColor(from: Int, to: Int, amount: Float): Int {
        val r = (Color.red(from) + (Color.red(to) - Color.red(from)) * amount).toInt().coerceIn(0, 255)
        val g = (Color.green(from) + (Color.green(to) - Color.green(from)) * amount).toInt().coerceIn(0, 255)
        val b = (Color.blue(from) + (Color.blue(to) - Color.blue(from)) * amount).toInt().coerceIn(0, 255)
        return Color.rgb(r, g, b)
    }

    private fun Char.isHexDigit(): Boolean =
        this in '0'..'9' || this in 'A'..'F' || this in 'a'..'f'
}
