package com.roaddeck.aaos.data

import android.content.ContentUris
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.util.LruCache
import androidx.documentfile.provider.DocumentFile
import java.io.ByteArrayOutputStream

class FolderMediaRepository(private val context: Context) {

    private val tracksById = LinkedHashMap<String, AudioTrack>()
    private val foldersById = LinkedHashMap<String, FolderNode>()
    private val missingEmbeddedArtwork = mutableSetOf<String>()
    private val artworkCache = object : LruCache<String, ByteArray>(8 * 1024 * 1024) {
        override fun sizeOf(key: String, value: ByteArray): Int = value.size.coerceAtLeast(1)
    }

    @Synchronized
    fun scan(savedRootTreeUri: String?): Pair<Int, Int> {
        tracksById.clear()
        foldersById.clear()

        val rootFolder = FolderNode(
            folderId = ROOT_ID,
            path = "",
            name = "Internal Storage",
            parentId = null
        )
        foldersById[ROOT_ID] = rootFolder

        val parsedTree = savedRootTreeUri?.let { Uri.parse(it) }
        val scannedFromSaf = if (parsedTree != null) {
            val docRoot = DocumentFile.fromTreeUri(context, parsedTree)
            if (docRoot != null && docRoot.canRead()) {
                rootFolder.name = docRoot.name ?: "Internal Storage"
                scanSafFolder(docRoot, "", ROOT_ID)
                true
            } else {
                false
            }
        } else {
            false
        }

        if (!scannedFromSaf) {
            scanMediaStoreFolders()
        }

        // Folders with subfolders never borrow cover art from children; they use ic_folder_waveform.
        return Pair((foldersById.size - 1).coerceAtLeast(0), tracksById.size)
    }

    private fun scanSafFolder(dir: DocumentFile, relPath: String, parentFolderId: String) {
        val children = dir.listFiles()
        var folderCover: Uri? = null
        val audioDocs = mutableListOf<DocumentFile>()
        val subDirs = mutableListOf<DocumentFile>()

        for (child in children) {
            val name = child.name ?: continue
            if (name.startsWith(".")) continue
            if (child.isDirectory) {
                subDirs.add(child)
            } else if (child.isFile) {
                val ext = name.substringAfterLast('.', "").lowercase()
                if (ext in IMAGE_EXTENSIONS && isBetterCover(name, folderCover != null)) {
                    folderCover = child.uri
                } else if (ext in AUDIO_EXTENSIONS) {
                    audioDocs.add(child)
                }
            }
        }

        val currentNode = foldersById.getValue(parentFolderId)
        if (folderCover != null) {
            currentNode.coverUri = folderCover
        }

        audioDocs.sortedBy { it.name?.lowercase() }.forEach { doc ->
            val fileName = doc.name ?: return@forEach
            val path = if (relPath.isEmpty()) fileName else "$relPath/$fileName"
            val mediaId = "track:$path"
            val fallbackTitle = fileName.substringBeforeLast('.')
            val fallbackAlbum = currentNode.name
            val track = AudioTrack(
                mediaId = mediaId,
                contentUri = doc.uri,
                title = fallbackTitle,
                artist = fallbackAlbum,
                album = fallbackAlbum,
                folderPath = relPath,
                fileName = fileName,
                trackNumber = parseLeadingTrackNumber(fileName),
                durationMs = 0L,
                folderCoverUri = folderCover
            )
            tracksById[mediaId] = track
            currentNode.trackIds.add(mediaId)
        }

        subDirs.sortedBy { it.name?.lowercase() }.forEach { sub ->
            val subName = sub.name ?: return@forEach
            val subPath = if (relPath.isEmpty()) subName else "$relPath/$subName"
            val subId = "folder:$subPath"
            val node = FolderNode(
                folderId = subId,
                path = subPath,
                name = subName,
                parentId = parentFolderId
            )
            foldersById[subId] = node
            currentNode.subfolderIds.add(subId)
            scanSafFolder(sub, subPath, subId)
        }
    }

    private fun scanMediaStoreFolders() {
        val collection = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
        } else {
            MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
        }

        val projection = mutableListOf(
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM,
            MediaStore.Audio.Media.ALBUM_ID,
            MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.TRACK,
            MediaStore.Audio.Media.DISPLAY_NAME
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            projection.add(MediaStore.Audio.Media.RELATIVE_PATH)
        }

        val selection = "${MediaStore.Audio.Media.IS_MUSIC} != 0"
        try {
            context.contentResolver.query(
                collection,
                projection.toTypedArray(),
                selection,
                null,
                "${MediaStore.Audio.Media.ALBUM} ASC, ${MediaStore.Audio.Media.TRACK} ASC"
            )?.use { cursor ->
                val idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
                val titleCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)
                val artistCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST)
                val albumCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM)
                val albumIdCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID)
                val durCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION)
                val trackCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TRACK)
                val nameCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME)
                val relCol = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    cursor.getColumnIndex(MediaStore.Audio.Media.RELATIVE_PATH)
                } else -1

                while (cursor.moveToNext()) {
                    val id = cursor.getLong(idCol)
                    val contentUri = ContentUris.withAppendedId(collection, id)
                    val albumId = cursor.getLong(albumIdCol)
                    val albumArtUri = ContentUris.withAppendedId(
                        Uri.parse("content://media/external/audio/albumart"),
                        albumId
                    )
                    val rawPath = if (relCol >= 0) cursor.getString(relCol).orEmpty() else ""
                    val folderPath = rawPath.trim('/').ifBlank { "Music" }
                    val folderId = ensureFolderHierarchy(folderPath)
                    val node = foldersById.getValue(folderId)
                    if (node.coverUri == null) {
                        node.coverUri = albumArtUri
                    }

                    val fileName = cursor.getString(nameCol) ?: "track_$id"
                    val mediaId = "ms:$id"
                    val trackNumRaw = cursor.getInt(trackCol)
                    val trackNumber = (trackNumRaw % 1000).takeIf { it > 0 }
                    tracksById[mediaId] = AudioTrack(
                        mediaId = mediaId,
                        contentUri = contentUri,
                        title = cursor.getString(titleCol) ?: fileName.substringBeforeLast('.'),
                        artist = cursor.getString(artistCol) ?: "Unknown Artist",
                        album = cursor.getString(albumCol) ?: node.name,
                        folderPath = folderPath,
                        fileName = fileName,
                        trackNumber = trackNumber,
                        durationMs = cursor.getLong(durCol).coerceAtLeast(0L),
                        folderCoverUri = albumArtUri
                    )
                    node.trackIds.add(mediaId)
                }
            }
        } catch (_: SecurityException) {
            // Permission not granted yet — MainActivity lets the driver pick a SAF folder directly
        }
    }

    private fun ensureFolderHierarchy(folderPath: String): String {
        val parts = folderPath.split('/').filter { it.isNotBlank() }
        var parentId = ROOT_ID
        var accPath = ""
        for (part in parts) {
            accPath = if (accPath.isEmpty()) part else "$accPath/$part"
            val currentId = "folder:$accPath"
            if (!foldersById.containsKey(currentId)) {
                foldersById[currentId] = FolderNode(
                    folderId = currentId,
                    path = accPath,
                    name = part,
                    parentId = parentId
                )
                foldersById.getValue(parentId).subfolderIds.add(currentId)
            }
            parentId = currentId
        }
        return parentId
    }

    @Synchronized
    fun hasTracks(): Boolean = tracksById.isNotEmpty()

    @Synchronized
    fun getFolder(folderId: String): FolderNode? = foldersById[folderId]

    @Synchronized
    fun getFolderIds(): List<String> = foldersById.keys.toList()

    @Synchronized
    fun getLeafFolders(): List<FolderNode> =
        foldersById.values
            .filter { it.subfolderIds.isEmpty() && it.trackIds.isNotEmpty() }
            .sortedBy { it.path.lowercase() }

    @Synchronized
    fun getTrack(mediaId: String): AudioTrack? = tracksById[mediaId]

    @Synchronized
    fun getAllTracksInFolderRecursive(folderId: String): List<AudioTrack> {
        val node = foldersById[folderId] ?: return emptyList()
        val result = mutableListOf<AudioTrack>()
        node.trackIds
            .mapNotNull { tracksById[it] }
            .sortedWith(compareBy({ it.trackNumber ?: Int.MAX_VALUE }, { it.fileName.lowercase() }))
            .forEach { result.add(it) }
        node.subfolderIds.forEach { subId ->
            result.addAll(getAllTracksInFolderRecursive(subId))
        }
        return result
    }

    /**
     * Resolves artwork for a folder node:
     * - Parent folders (containing subfolders) ALWAYS display the navy/accent Folder-Waveform icon.
     * - Leaf folders check custom override -> real folder cover -> deterministic 20-cover preset.
     */
    fun loadFolderArtworkBytes(
        folder: FolderNode,
        accentColorInt: Int,
        coverOverrides: Map<String, String>
    ): ByteArray {
        if (folder.subfolderIds.isNotEmpty()) {
            return CoverArtPack.renderFolderWaveformBytes(accentColorInt)
        }
        resolveOverrideBytes(coverOverrides[folder.path])?.let { return it }
        loadUriArtworkBytes(folder.coverUri)?.let { return it }
        return CoverArtPack.deterministicBytesFor(folder.path)
    }

    /**
     * Loads artwork for an individual track:
     * - Folder custom override (if chosen by user) -> embedded ID3/MP4 art -> folder cover.jpg -> deterministic preset.
     */
    fun loadArtworkBytes(
        track: AudioTrack,
        coverOverrides: Map<String, String> = emptyMap()
    ): ByteArray = synchronized(this) {
        resolveOverrideBytes(coverOverrides[track.folderPath])?.let { return it }
        // A single folder cover is faster to load and can serve every track in that folder.
        loadUriArtworkBytes(track.folderCoverUri)?.let { return it }

        val cacheKey = "embedded:${track.contentUri}"
        artworkCache.get(cacheKey)?.let { return it }
        if (track.contentUri.toString() !in missingEmbeddedArtwork) {
            val retriever = MediaMetadataRetriever()
            val embedded = try {
                retriever.setDataSource(context, track.contentUri)
                retriever.embeddedPicture
            } catch (_: Exception) {
                null
            } finally {
                try {
                    retriever.release()
                } catch (_: Exception) {
                }
            }
            if (embedded != null) {
                val image = shrinkImageIfNeeded(embedded)
                artworkCache.put(cacheKey, image)
                return image
            }
            missingEmbeddedArtwork.add(track.contentUri.toString())
        }
        CoverArtPack.deterministicBytesFor(track.folderPath)
    }

    private fun resolveOverrideBytes(overrideValue: String?): ByteArray? {
        if (overrideValue.isNullOrBlank()) return null
        return when {
            overrideValue.startsWith("preset:") -> {
                val id = overrideValue.removePrefix("preset:")
                CoverArtPack.presetBytes(id)
            }
            overrideValue.startsWith("uri:") -> {
                val uri = Uri.parse(overrideValue.removePrefix("uri:"))
                loadUriArtworkBytes(uri)
            }
            else -> null
        }
    }

    @Synchronized
    fun loadUriArtworkBytes(uri: Uri?): ByteArray? {
        if (uri == null) return null
        val cacheKey = "uri:$uri"
        artworkCache.get(cacheKey)?.let { return it }
        return try {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                val image = shrinkImageIfNeeded(stream.readBytes())
                artworkCache.put(cacheKey, image)
                image
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun shrinkImageIfNeeded(bytes: ByteArray): ByteArray {
        if (bytes.size <= MAX_ARTWORK_BYTES) return bytes
        val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return bytes
        val maxSide = 512
        val scale = maxSide.toFloat() / maxOf(bitmap.width, bitmap.height).coerceAtLeast(1)
        val targetW = (bitmap.width * scale).toInt().coerceAtLeast(1)
        val targetH = (bitmap.height * scale).toInt().coerceAtLeast(1)
        val scaled = Bitmap.createScaledBitmap(bitmap, targetW, targetH, true)
        val out = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, 85, out)
        return out.toByteArray()
    }

    private fun isBetterCover(name: String, alreadyHasCover: Boolean): Boolean {
        if (!alreadyHasCover) return true
        val lower = name.substringBeforeLast('.').lowercase()
        return lower in PRIORITY_COVER_NAMES
    }

    private fun parseLeadingTrackNumber(fileName: String): Int? {
        val match = Regex("^(\\d{1,3})[\\s._-]+").find(fileName)
        return match?.groupValues?.get(1)?.toIntOrNull()
    }

    companion object {
        const val ROOT_ID = "root:internal_storage"
        const val PLAY_FOLDER_PREFIX = "action:play_folder:"
        const val QUEUE_FOLDER_PREFIX = "action:queue_folder:"
        private const val MAX_ARTWORK_BYTES = 350_000
        private val AUDIO_EXTENSIONS = setOf("mp3", "flac", "wav", "m4a", "aac", "ogg", "opus", "aiff")
        private val IMAGE_EXTENSIONS = setOf("jpg", "jpeg", "png", "webp")
        private val PRIORITY_COVER_NAMES = setOf("cover", "folder", "front", "album", "artwork")
    }
}
