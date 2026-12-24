package com.roaddeck.aaos.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

class PlaybackStateStore(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun saveRootTreeUri(uriString: String?) {
        prefs.edit().putString(KEY_ROOT_TREE_URI, uriString).apply()
    }

    fun getRootTreeUri(): String? = prefs.getString(KEY_ROOT_TREE_URI, null)

    fun saveAccentColorId(id: String) {
        prefs.edit().putString(KEY_ACCENT_COLOR_ID, id).apply()
    }

    fun getAccentColorId(): String =
        prefs.getString(KEY_ACCENT_COLOR_ID, AccentPalette.DEFAULT_ID) ?: AccentPalette.DEFAULT_ID

    fun saveCustomAccentHex(hex: String) {
        prefs.edit().putString(KEY_ACCENT_CUSTOM_HEX, hex).apply()
    }

    fun getCustomAccentHex(): String? = prefs.getString(KEY_ACCENT_CUSTOM_HEX, null)

    fun saveLibraryCounts(folderCount: Int, trackCount: Int) {
        prefs.edit().putInt(KEY_FOLDER_COUNT, folderCount).putInt(KEY_TRACK_COUNT, trackCount).apply()
    }

    fun getLibraryCounts(): Pair<Int, Int> =
        prefs.getInt(KEY_FOLDER_COUNT, 0) to prefs.getInt(KEY_TRACK_COUNT, 0)

    fun saveFolderCoverOverride(folderPath: String, value: String?) {
        val current = getAllFolderCoverOverrides().toMutableMap()
        if (value.isNullOrBlank()) {
            current.remove(folderPath)
        } else {
            current[folderPath] = value
        }
        val json = JSONObject()
        current.forEach { (k, v) -> json.put(k, v) }
        prefs.edit().putString(KEY_FOLDER_COVER_OVERRIDES, json.toString()).apply()
    }

    fun getFolderCoverOverride(folderPath: String): String? =
        getAllFolderCoverOverrides()[folderPath]

    fun getAllFolderCoverOverrides(): Map<String, String> {
        val raw = prefs.getString(KEY_FOLDER_COVER_OVERRIDES, null) ?: return emptyMap()
        return try {
            val json = JSONObject(raw)
            val out = LinkedHashMap<String, String>()
            val keys = json.keys()
            while (keys.hasNext()) {
                val key = keys.next()
                val v = json.optString(key)
                if (v.isNotBlank()) out[key] = v
            }
            out
        } catch (_: Exception) {
            emptyMap()
        }
    }

    fun saveResumeState(state: SavedResumeState) {
        val queueArray = JSONArray()
        state.queueMediaIds.forEach { queueArray.put(it) }

        val json = JSONObject().apply {
            put("rootTreeUri", state.rootTreeUri ?: JSONObject.NULL)
            put("currentMediaId", state.currentMediaId ?: JSONObject.NULL)
            put("currentTitle", state.currentTitle ?: JSONObject.NULL)
            put("currentArtist", state.currentArtist ?: JSONObject.NULL)
            put("currentFolder", state.currentFolder ?: JSONObject.NULL)
            put("positionMs", state.positionMs)
            put("durationMs", state.durationMs)
            put("queueMediaIds", queueArray)
            put("queueIndex", state.queueIndex)
            put("shuffleEnabled", state.shuffleEnabled)
            put("repeatMode", state.repeatMode)
            put("savedAtMs", state.savedAtMs)
        }

        prefs.edit().putString(KEY_RESUME_JSON, json.toString()).apply()
    }

    fun loadResumeState(): SavedResumeState? {
        val raw = prefs.getString(KEY_RESUME_JSON, null) ?: return null
        return try {
            val json = JSONObject(raw)
            val queueArray = json.optJSONArray("queueMediaIds") ?: JSONArray()
            val queueIds = mutableListOf<String>()
            for (i in 0 until queueArray.length()) {
                val id = queueArray.optString(i)
                if (id.isNotBlank()) queueIds.add(id)
            }
            SavedResumeState(
                rootTreeUri = json.optString("rootTreeUri").takeIf { it.isNotBlank() && it != "null" },
                currentMediaId = json.optString("currentMediaId").takeIf { it.isNotBlank() && it != "null" },
                currentTitle = json.optString("currentTitle").takeIf { it.isNotBlank() && it != "null" },
                currentArtist = json.optString("currentArtist").takeIf { it.isNotBlank() && it != "null" },
                currentFolder = json.optString("currentFolder").takeIf { it.isNotBlank() && it != "null" },
                positionMs = json.optLong("positionMs", 0L).coerceAtLeast(0L),
                durationMs = json.optLong("durationMs", 0L).coerceAtLeast(0L),
                queueMediaIds = queueIds,
                queueIndex = json.optInt("queueIndex", 0).coerceAtLeast(0),
                shuffleEnabled = json.optBoolean("shuffleEnabled", false),
                repeatMode = json.optInt("repeatMode", 0),
                savedAtMs = json.optLong("savedAtMs", 0L)
            )
        } catch (_: Exception) {
            null
        }
    }

    fun clearResumeState() {
        prefs.edit().remove(KEY_RESUME_JSON).apply()
    }

    companion object {
        private const val PREFS_NAME = "roaddeck_playback_prefs"
        private const val KEY_ROOT_TREE_URI = "root_tree_uri"
        private const val KEY_RESUME_JSON = "resume_state_json"
        private const val KEY_ACCENT_COLOR_ID = "accent_color_id"
        private const val KEY_ACCENT_CUSTOM_HEX = "accent_custom_hex"
        private const val KEY_FOLDER_COUNT = "library_folder_count"
        private const val KEY_TRACK_COUNT = "library_track_count"
        private const val KEY_FOLDER_COVER_OVERRIDES = "folder_cover_overrides_json"

    }
}
