package com.roaddeck.aaos.data

import android.net.Uri

data class AudioTrack(
    val mediaId: String,
    val contentUri: Uri,
    val title: String,
    val artist: String,
    val album: String,
    val folderPath: String,
    val fileName: String,
    val trackNumber: Int?,
    val durationMs: Long,
    val folderCoverUri: Uri?
)

data class FolderNode(
    val folderId: String,
    val path: String,
    var name: String,
    val parentId: String?,
    val subfolderIds: MutableList<String> = mutableListOf(),
    val trackIds: MutableList<String> = mutableListOf(),
    var coverUri: Uri? = null
)

data class SavedResumeState(
    val rootTreeUri: String?,
    val currentMediaId: String?,
    val currentTitle: String?,
    val currentArtist: String?,
    val currentFolder: String?,
    val positionMs: Long,
    val durationMs: Long,
    val queueMediaIds: List<String>,
    val queueIndex: Int,
    val shuffleEnabled: Boolean,
    val repeatMode: Int,
    val savedAtMs: Long
)
