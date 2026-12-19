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
    }
}
