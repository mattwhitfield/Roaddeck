package com.roaddeck.aaos.data

import android.graphics.Color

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

    val options: List<AccentOption> = listOf(
        AccentOption(id = "icon-blue", label = "Icon Blue", colorHex = "#018AFD", onAccentHex = "#FFFFFF", isDefault = true),
        AccentOption(id = "amber", label = "Amber", colorHex = "#E8922D", onAccentHex = "#11151B"),
        AccentOption(id = "emerald", label = "Emerald", colorHex = "#10B981", onAccentHex = "#08120F"),
        AccentOption(id = "coral", label = "Coral", colorHex = "#F97352", onAccentHex = "#11151B"),
        AccentOption(id = "violet", label = "Violet", colorHex = "#8B7AF5", onAccentHex = "#FFFFFF"),
        AccentOption(id = "ice", label = "Slate Ice", colorHex = "#64A3B8", onAccentHex = "#0A1114")
    )

    fun byId(id: String?): AccentOption =
        options.firstOrNull { it.id == id } ?: options.first()
}
