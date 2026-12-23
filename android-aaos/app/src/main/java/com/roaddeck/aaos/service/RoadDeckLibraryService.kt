package com.roaddeck.aaos.service

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.common.Timeline
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.CommandButton
import androidx.media3.session.LibraryResult
import androidx.media3.session.MediaLibraryService
import androidx.media3.session.MediaSession
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import com.google.common.collect.ImmutableList
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.SettableFuture
import com.roaddeck.aaos.data.AccentPalette
import com.roaddeck.aaos.data.AudioTrack
import com.roaddeck.aaos.data.FolderMediaRepository
import com.roaddeck.aaos.data.PlaybackStateStore
import com.roaddeck.aaos.data.SavedResumeState
import com.roaddeck.aaos.ui.MainActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

@UnstableApi
class RoadDeckLibraryService : MediaLibraryService() {

    private lateinit var player: ExoPlayer
    private lateinit var mediaLibrarySession: MediaLibrarySession
    private lateinit var repository: FolderMediaRepository
    private lateinit var stateStore: PlaybackStateStore

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val mainHandler = Handler(Looper.getMainLooper())
    private val scanMutex = Mutex()

    @Volatile
    private var initialScanJob: Job? = null

    @Volatile
    private var playbackResumptionTriggered = false

    @Volatile
    private var isDestroyed = false

    private var isRestoringQueue = false
    private var retryAttempt = 0
    private var storageReceiverRegistered = false

    private data class ResolvedQueue(val items: List<MediaItem>, val startIndex: Int)

    private val savePositionRunnable = object : Runnable {
        override fun run() {
            saveCurrentPlaybackState()
            if (::player.isInitialized && player.isPlaying) {
                mainHandler.postDelayed(this, SAVE_INTERVAL_MS)
            }
        }
    }

    private val retryScanRunnable = Runnable {
        if (!isDestroyed) {
            triggerStorageScan(notifyOnChanges = true, allowAutoRetry = true)
        }
    }

    private val mountRescanRunnable = Runnable {
        if (!isDestroyed) {
            retryAttempt = 0
            triggerStorageScan(notifyOnChanges = true, allowAutoRetry = true)
        }
    }

    private val storageMountReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val action = intent?.action ?: return
            if (action == Intent.ACTION_MEDIA_MOUNTED || action == Intent.ACTION_MEDIA_SCANNER_FINISHED) {
                mainHandler.removeCallbacks(mountRescanRunnable)
                mainHandler.postDelayed(mountRescanRunnable, MOUNT_RESCAN_DEBOUNCE_MS)
            }
        }
    }

    override fun onCreate() {
        super.onCreate()
        repository = FolderMediaRepository(this)
        stateStore = PlaybackStateStore(this)

        val audioAttributes = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build()

        player = ExoPlayer.Builder(this)
            .setAudioAttributes(audioAttributes, /* handleAudioFocus= */ true)
            .setHandleAudioBecomingNoisy(true)
            .build()

        player.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) {
                if (isPlaying) {
                    mainHandler.removeCallbacks(savePositionRunnable)
                    mainHandler.postDelayed(savePositionRunnable, SAVE_INTERVAL_MS)
                } else {
                    mainHandler.removeCallbacks(savePositionRunnable)
                    saveCurrentPlaybackState()
                }
            }

            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                saveCurrentPlaybackState()
            }

            override fun onPositionDiscontinuity(
                oldPosition: Player.PositionInfo,
                newPosition: Player.PositionInfo,
                reason: Int
            ) {
                saveCurrentPlaybackState()
            }

            override fun onTimelineChanged(timeline: Timeline, reason: Int) {
                if (reason == Player.TIMELINE_CHANGE_REASON_PLAYLIST_CHANGED) {
                    saveCurrentPlaybackState()
                }
            }

            override fun onShuffleModeEnabledChanged(shuffleModeEnabled: Boolean) {
                saveCurrentPlaybackState()
            }

            override fun onRepeatModeChanged(repeatMode: Int) {
                saveCurrentPlaybackState()
            }
        })

        val sessionActivityPendingIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val addCurrentFolderButton = CommandButton.Builder()
            .setDisplayName("Queue Folder")
            .setSessionCommand(SessionCommand(CMD_QUEUE_CURRENT_FOLDER, Bundle.EMPTY))
            .setIconResId(android.R.drawable.ic_menu_add)
            .build()

        mediaLibrarySession = MediaLibrarySession.Builder(this, player, LibraryCallback())
            .setSessionActivity(sessionActivityPendingIntent)
            .setCustomLayout(ImmutableList.of(addCurrentFolderButton))
            .build()

        registerStorageReceiver()
        initialScanJob = triggerStorageScan(notifyOnChanges = true, allowAutoRetry = true)
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaLibrarySession =
        mediaLibrarySession

    override fun onTaskRemoved(rootIntent: Intent?) {
        saveCurrentPlaybackState()
        if (!player.playWhenReady || player.mediaItemCount == 0) {
            stopSelf()
        }
    }

    override fun onDestroy() {
        isDestroyed = true
        mainHandler.removeCallbacks(savePositionRunnable)
        mainHandler.removeCallbacks(retryScanRunnable)
        mainHandler.removeCallbacks(mountRescanRunnable)
        unregisterStorageReceiver()
        saveCurrentPlaybackState()
        mediaLibrarySession.release()
        player.release()
        scope.cancel()
        super.onDestroy()
    }

    private fun registerStorageReceiver() {
        if (storageReceiverRegistered) return
        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_MEDIA_MOUNTED)
            addAction(Intent.ACTION_MEDIA_SCANNER_FINISHED)
            addDataScheme("file")
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(storageMountReceiver, filter, Context.RECEIVER_EXPORTED)
        } else {
            registerReceiver(storageMountReceiver, filter)
        }
        storageReceiverRegistered = true
    }

    private fun unregisterStorageReceiver() {
        if (!storageReceiverRegistered) return
        try {
            unregisterReceiver(storageMountReceiver)
        } catch (_: IllegalArgumentException) {
        }
        storageReceiverRegistered = false
    }

    private suspend fun performScan(): Pair<Int, Int> = scanMutex.withLock {
        repository.scan(stateStore.getRootTreeUri())
    }

    private fun needsStorageRetry(trackCount: Int): Boolean {
        if (trackCount == 0) return true
        val saved = stateStore.loadResumeState() ?: return false
        if (saved.queueMediaIds.isEmpty()) return false
        return saved.queueMediaIds.none { repository.getTrack(it) != null }
    }

    private fun scheduleStorageRetry() {
        if (isDestroyed || retryAttempt >= STORAGE_RETRY_DELAYS_MS.size) return
        val delayMs = STORAGE_RETRY_DELAYS_MS[retryAttempt++]
        mainHandler.removeCallbacks(retryScanRunnable)
        mainHandler.postDelayed(retryScanRunnable, delayMs)
    }

    private fun triggerStorageScan(notifyOnChanges: Boolean, allowAutoRetry: Boolean): Job =
        scope.launch {
            val (_, trackCount) = performScan()
            val shouldRetry = allowAutoRetry && needsStorageRetry(trackCount)
            mainHandler.post {
                if (isDestroyed) return@post
                if (notifyOnChanges && trackCount > 0) {
                    mediaLibrarySession.notifyChildrenChanged(
                        FolderMediaRepository.ROOT_ID,
                        Int.MAX_VALUE,
                        null
                    )
                }
                restoreSavedQueueWithoutAutoplay()
                if (shouldRetry) {
                    scheduleStorageRetry()
                } else {
                    retryAttempt = 0
                }
            }
        }

    private fun resolveSavedQueue(saved: SavedResumeState): ResolvedQueue? {
        val resolvedTracks = saved.queueMediaIds.mapNotNull { id -> repository.getTrack(id) }
        if (resolvedTracks.isEmpty()) return null
        val items = resolvedTracks.map { buildPlayableMediaItem(it, includeArtwork = true) }
        val matchedIndex = saved.currentMediaId?.let { currentId ->
            resolvedTracks.indexOfFirst { it.mediaId == currentId }.takeIf { it >= 0 }
        }
        val startIndex = matchedIndex ?: saved.queueIndex.coerceIn(0, items.lastIndex)
        return ResolvedQueue(items, startIndex)
    }

    private fun restoreSavedQueueWithoutAutoplay() {
        if (player.mediaItemCount > 0 || player.playWhenReady || playbackResumptionTriggered) return
        val saved = stateStore.loadResumeState() ?: return
        if (saved.queueMediaIds.isEmpty()) return

        val resolved = resolveSavedQueue(saved) ?: return
        isRestoringQueue = true
        try {
            player.shuffleModeEnabled = saved.shuffleEnabled
            player.repeatMode = saved.repeatMode
            player.setMediaItems(resolved.items, resolved.startIndex, saved.positionMs)
            player.prepare()
            player.playWhenReady = false
        } finally {
            isRestoringQueue = false
        }
    }

    private fun saveCurrentPlaybackState() {
        if (isRestoringQueue || !::player.isInitialized || player.mediaItemCount == 0) return
        val currentIdx = player.currentMediaItemIndex.coerceIn(0, player.mediaItemCount - 1)
        val queueIds = mutableListOf<String>()
        for (i in 0 until player.mediaItemCount) {
            queueIds.add(player.getMediaItemAt(i).mediaId)
        }
        val currentItem = player.currentMediaItem
        val currentTrack = currentItem?.mediaId?.let { repository.getTrack(it) }

        val snapshot = SavedResumeState(
            rootTreeUri = stateStore.getRootTreeUri(),
            currentMediaId = currentItem?.mediaId,
            currentTitle = currentTrack?.title ?: currentItem?.mediaMetadata?.title?.toString(),
            currentArtist = currentTrack?.artist ?: currentItem?.mediaMetadata?.artist?.toString(),
            currentFolder = currentTrack?.folderPath,
            positionMs = player.currentPosition.coerceAtLeast(0L),
            durationMs = player.duration.takeIf { it > 0 } ?: 0L,
            queueMediaIds = queueIds,
            queueIndex = currentIdx,
            shuffleEnabled = player.shuffleModeEnabled,
            repeatMode = player.repeatMode,
            savedAtMs = System.currentTimeMillis()
        )
        stateStore.saveResumeState(snapshot)
    }

    private fun buildFolderMediaItem(folderId: String): MediaItem? {
        val node = repository.getFolder(folderId) ?: return null
        val metadataBuilder = MediaMetadata.Builder()
            .setTitle(node.name)
            .setIsBrowsable(true)
            .setIsPlayable(false)
            .setMediaType(MediaMetadata.MEDIA_TYPE_FOLDER_ALBUMS)

        val accentInt = AccentPalette.resolve(
            stateStore.getAccentColorId(),
            stateStore.getCustomAccentHex()
        ).colorInt
        val overrides = stateStore.getAllFolderCoverOverrides()
        val artBytes = repository.loadFolderArtworkBytes(node, accentInt, overrides)
        metadataBuilder.setArtworkData(artBytes, MediaMetadata.PICTURE_TYPE_FRONT_COVER)

        return MediaItem.Builder()
            .setMediaId(node.folderId)
            .setMediaMetadata(metadataBuilder.build())
            .build()
    }

    private fun buildFolderActionItem(mediaId: String, title: String, subtitle: String): MediaItem {
        val metadata = MediaMetadata.Builder()
            .setTitle(title)
            .setSubtitle(subtitle)
            .setIsBrowsable(false)
            .setIsPlayable(true)
            .setMediaType(MediaMetadata.MEDIA_TYPE_MIXED)
            .build()

        return MediaItem.Builder()
            .setMediaId(mediaId)
            .setMediaMetadata(metadata)
            .build()
    }

    private fun buildPlayableMediaItem(track: AudioTrack, includeArtwork: Boolean): MediaItem {
        val metadataBuilder = MediaMetadata.Builder()
            .setTitle(track.title)
            .setArtist(track.artist)
            .setAlbumTitle(track.album)
            .setTrackNumber(track.trackNumber)
            .setIsBrowsable(false)
            .setIsPlayable(true)
            .setMediaType(MediaMetadata.MEDIA_TYPE_MUSIC)

        if (includeArtwork) {
            val overrides = stateStore.getAllFolderCoverOverrides()
            val artBytes = repository.loadArtworkBytes(track, overrides)
            metadataBuilder.setArtworkData(artBytes, MediaMetadata.PICTURE_TYPE_FRONT_COVER)
        }

        return MediaItem.Builder()
            .setMediaId(track.mediaId)
            .setUri(track.contentUri)
            .setMediaMetadata(metadataBuilder.build())
            .build()
    }

    private fun findTracks(query: String): List<AudioTrack> {
        val tracks = repository.getAllTracksInFolderRecursive(FolderMediaRepository.ROOT_ID)
        val terms = query.trim().lowercase().split(Regex("\\s+")).filter { it.isNotBlank() }
        if (terms.isEmpty()) return tracks
        return tracks.filter { track ->
            val searchableText = "${track.title} ${track.artist} ${track.album} ${track.folderPath} ${track.fileName}"
                .lowercase()
            terms.all(searchableText::contains)
        }
    }

    private inner class LibraryCallback : MediaLibrarySession.Callback {

        override fun onSearch(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            query: String,
            params: LibraryParams?
        ): ListenableFuture<LibraryResult<Void>> {
            val future = SettableFuture.create<LibraryResult<Void>>()
            scope.launch {
                initialScanJob?.join()
                val resultCount = findTracks(query).size
                withContext(Dispatchers.Main) {
                    if (!isDestroyed && query.isNotBlank()) {
                        session.notifySearchResultChanged(browser, query, resultCount, params)
                    }
                    future.set(LibraryResult.ofVoid(params))
                }
            }
            return future
        }

        override fun onGetSearchResult(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            query: String,
            page: Int,
            pageSize: Int,
            params: LibraryParams?
        ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> {
            val future = SettableFuture.create<LibraryResult<ImmutableList<MediaItem>>>()
            scope.launch {
                initialScanJob?.join()
                val matchingTracks = findTracks(query)
                val start = (page.toLong() * pageSize).coerceAtMost(matchingTracks.size.toLong()).toInt()
                val results = matchingTracks.drop(start).take(pageSize)
                    .map { buildPlayableMediaItem(it, includeArtwork = true) }
                future.set(LibraryResult.ofItemList(ImmutableList.copyOf(results), params))
            }
            return future
        }

        override fun onConnect(
            session: MediaSession,
            controller: MediaSession.ControllerInfo
        ): MediaSession.ConnectionResult {
            val sessionCommands = MediaSession.ConnectionResult.DEFAULT_SESSION_AND_LIBRARY_COMMANDS
                .buildUpon()
                .add(SessionCommand(CMD_QUEUE_CURRENT_FOLDER, Bundle.EMPTY))
                .add(SessionCommand(CMD_RESCAN_STORAGE, Bundle.EMPTY))
                .build()
            return MediaSession.ConnectionResult.AcceptedResultBuilder(session)
                .setAvailableSessionCommands(sessionCommands)
                .build()
        }

        override fun onCustomCommand(
            session: MediaSession,
            controller: MediaSession.ControllerInfo,
            customCommand: SessionCommand,
            args: Bundle
        ): ListenableFuture<SessionResult> {
            return when (customCommand.customAction) {
                CMD_RESCAN_STORAGE -> {
                    val future = SettableFuture.create<SessionResult>()
                    scope.launch {
                        try {
                            val (folderCount, trackCount) = performScan()
                            withContext(Dispatchers.Main) {
                                if (!isDestroyed) {
                                    mediaLibrarySession.notifyChildrenChanged(
                                        FolderMediaRepository.ROOT_ID,
                                        Int.MAX_VALUE,
                                        null
                                    )
                                }
                                val extras = Bundle().apply {
                                    putInt(EXTRA_SCAN_FOLDER_COUNT, folderCount)
                                    putInt(EXTRA_SCAN_TRACK_COUNT, trackCount)
                                }
                                future.set(SessionResult(SessionResult.RESULT_SUCCESS, extras))
                            }
                        } catch (error: Exception) {
                            future.setException(error)
                        }
                    }
                    future
                }
                CMD_QUEUE_CURRENT_FOLDER -> {
                    val currentId = player.currentMediaItem?.mediaId
                    val folderPath = currentId?.let { repository.getTrack(it)?.folderPath } ?: ""
                    val folderId = if (folderPath.isBlank()) {
                        FolderMediaRepository.ROOT_ID
                    } else {
                        "folder:$folderPath"
                    }
                    val folderTracks = repository.getAllTracksInFolderRecursive(folderId)
                    val items = folderTracks.map { buildPlayableMediaItem(it, includeArtwork = true) }
                    player.addMediaItems(items)
                    saveCurrentPlaybackState()
                    Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
                }
                else -> Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_NOT_SUPPORTED))
            }
        }

        override fun onGetLibraryRoot(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            params: LibraryParams?
        ): ListenableFuture<LibraryResult<MediaItem>> {
            val root = buildFolderMediaItem(FolderMediaRepository.ROOT_ID)
                ?: return Futures.immediateFuture(LibraryResult.ofError(LibraryResult.RESULT_ERROR_IO))
            return Futures.immediateFuture(LibraryResult.ofItem(root, params))
        }

        override fun onGetChildren(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            parentId: String,
            page: Int,
            pageSize: Int,
            params: LibraryParams?
        ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> {
            val future = SettableFuture.create<LibraryResult<ImmutableList<MediaItem>>>()
            scope.launch {
                initialScanJob?.join()
                val node = repository.getFolder(parentId)
                if (node == null) {
                    future.set(LibraryResult.ofError(LibraryResult.RESULT_ERROR_BAD_VALUE))
                    return@launch
                }

                val children = mutableListOf<MediaItem>()
                val allRecursiveTracks = repository.getAllTracksInFolderRecursive(parentId)

                // Dedicated one-tap actions at the top of every folder in AAOS Media Center
                if (allRecursiveTracks.isNotEmpty()) {
                    children.add(
                        buildFolderActionItem(
                            mediaId = "${FolderMediaRepository.PLAY_FOLDER_PREFIX}$parentId",
                            title = "Play Folder",
                            subtitle = "${allRecursiveTracks.size} tracks"
                        )
                    )
                    children.add(
                        buildFolderActionItem(
                            mediaId = "${FolderMediaRepository.QUEUE_FOLDER_PREFIX}$parentId",
                            title = "Add Folder to Queue",
                            subtitle = "Append ${allRecursiveTracks.size} tracks"
                        )
                    )
                }

                node.subfolderIds.forEach { subId ->
                    buildFolderMediaItem(subId)?.let { children.add(it) }
                }

                node.trackIds
                    .mapNotNull { repository.getTrack(it) }
                    .sortedWith(compareBy({ it.trackNumber ?: Int.MAX_VALUE }, { it.fileName.lowercase() }))
                    .forEach { track ->
                        children.add(buildPlayableMediaItem(track, includeArtwork = true))
                    }

                val start = (page * pageSize).coerceAtLeast(0).coerceAtMost(children.size)
                val end = (start + pageSize).coerceAtMost(children.size)
                future.set(
                    LibraryResult.ofItemList(
                        ImmutableList.copyOf(children.subList(start, end)),
                        params
                    )
                )
            }
            return future
        }

        override fun onGetItem(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            mediaId: String
        ): ListenableFuture<LibraryResult<MediaItem>> {
            val folderItem = repository.getFolder(mediaId)?.let { buildFolderMediaItem(it.folderId) }
            if (folderItem != null) {
                return Futures.immediateFuture(LibraryResult.ofItem(folderItem, null))
            }
            val trackItem = repository.getTrack(mediaId)?.let { buildPlayableMediaItem(it, includeArtwork = true) }
                ?: return Futures.immediateFuture(LibraryResult.ofError(LibraryResult.RESULT_ERROR_BAD_VALUE))
            return Futures.immediateFuture(LibraryResult.ofItem(trackItem, null))
        }

        override fun onSetMediaItems(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            mediaItems: MutableList<MediaItem>,
            startIndex: Int,
            startPositionMs: Long
        ): ListenableFuture<MediaSession.MediaItemsWithStartPosition> {
            val searchQuery = mediaItems.firstOrNull()?.requestMetadata?.searchQuery
            if (searchQuery != null) {
                val matches = findTracks(searchQuery)
                val playableItems = matches.map { buildPlayableMediaItem(it, includeArtwork = true) }
                return Futures.immediateFuture(
                    MediaSession.MediaItemsWithStartPosition(playableItems, 0, 0L)
                )
            }

            val firstId = mediaItems.firstOrNull()?.mediaId.orEmpty()
            if (firstId.startsWith(FolderMediaRepository.QUEUE_FOLDER_PREFIX)) {
                val folderId = firstId.removePrefix(FolderMediaRepository.QUEUE_FOLDER_PREFIX)
                val folderTracks = repository.getAllTracksInFolderRecursive(folderId)
                val queueItems = folderTracks.map { buildPlayableMediaItem(it, includeArtwork = true) }

                val existing = mutableListOf<MediaItem>()
                for (i in 0 until player.mediaItemCount) {
                    existing.add(player.getMediaItemAt(i))
                }
                val merged = existing + queueItems
                val keepIndex = if (existing.isEmpty()) 0 else player.currentMediaItemIndex.coerceIn(0, existing.lastIndex)
                val keepPos = if (existing.isEmpty()) 0L else player.currentPosition.coerceAtLeast(0L)
                return Futures.immediateFuture(
                    MediaSession.MediaItemsWithStartPosition(merged, keepIndex, keepPos)
                )
            }

            if (firstId.startsWith(FolderMediaRepository.PLAY_FOLDER_PREFIX)) {
                val folderId = firstId.removePrefix(FolderMediaRepository.PLAY_FOLDER_PREFIX)
                val folderTracks = repository.getAllTracksInFolderRecursive(folderId)
                val folderItems = folderTracks.map { buildPlayableMediaItem(it, includeArtwork = true) }
                return Futures.immediateFuture(
                    MediaSession.MediaItemsWithStartPosition(folderItems, 0, 0L)
                )
            }

            val resolved = mediaItems.mapNotNull { item ->
                repository.getTrack(item.mediaId)?.let { track ->
                    buildPlayableMediaItem(track, includeArtwork = true)
                }
            }
            val safeIndex = if (resolved.isEmpty()) 0 else startIndex.coerceIn(0, resolved.lastIndex)
            val safePos = if (startPositionMs == C.TIME_UNSET) 0L else startPositionMs.coerceAtLeast(0L)
            return Futures.immediateFuture(
                MediaSession.MediaItemsWithStartPosition(resolved, safeIndex, safePos)
            )
        }

        override fun onAddMediaItems(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            mediaItems: MutableList<MediaItem>
        ): ListenableFuture<MutableList<MediaItem>> {
            val resolved = mutableListOf<MediaItem>()
            for (item in mediaItems) {
                val id = item.mediaId
                when {
                    id.startsWith(FolderMediaRepository.PLAY_FOLDER_PREFIX) -> {
                        val folderId = id.removePrefix(FolderMediaRepository.PLAY_FOLDER_PREFIX)
                        repository.getAllTracksInFolderRecursive(folderId).forEach {
                            resolved.add(buildPlayableMediaItem(it, includeArtwork = true))
                        }
                    }
                    id.startsWith(FolderMediaRepository.QUEUE_FOLDER_PREFIX) -> {
                        val folderId = id.removePrefix(FolderMediaRepository.QUEUE_FOLDER_PREFIX)
                        repository.getAllTracksInFolderRecursive(folderId).forEach {
                            resolved.add(buildPlayableMediaItem(it, includeArtwork = true))
                        }
                    }
                    else -> {
                        repository.getTrack(id)?.let { track ->
                            resolved.add(buildPlayableMediaItem(track, includeArtwork = true))
                        }
                    }
                }
            }
            return Futures.immediateFuture(resolved)
        }

        override fun onPlaybackResumption(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo
        ): ListenableFuture<MediaSession.MediaItemsWithStartPosition> {
            playbackResumptionTriggered = true
            val future = SettableFuture.create<MediaSession.MediaItemsWithStartPosition>()
            scope.launch {
                val saved = stateStore.loadResumeState()
                if (saved == null || saved.queueMediaIds.isEmpty()) {
                    playbackResumptionTriggered = false
                    future.setException(IllegalStateException("No saved playback state"))
                    return@launch
                }

                initialScanJob?.join()
                var resolved = resolveSavedQueue(saved)

                // If storage is still mounting right after deep-sleep wake, retry briefly before failing.
                var rescanned = false
                if (resolved == null) {
                    for (delayMs in RESUME_RETRY_DELAYS_MS) {
                        delay(delayMs)
                        performScan()
                        rescanned = true
                        resolved = resolveSavedQueue(saved)
                        if (resolved != null) break
                    }
                }

                if (resolved == null) {
                    playbackResumptionTriggered = false
                    future.setException(IllegalStateException("Saved tracks unavailable"))
                    return@launch
                }

                withContext(Dispatchers.Main) {
                    if (isDestroyed) {
                        future.setException(IllegalStateException("Service destroyed"))
                        return@withContext
                    }
                    if (rescanned) {
                        mediaLibrarySession.notifyChildrenChanged(
                            FolderMediaRepository.ROOT_ID,
                            Int.MAX_VALUE,
                            null
                        )
                    }
                    mainHandler.removeCallbacks(retryScanRunnable)
                    retryAttempt = 0
                    isRestoringQueue = true
                    try {
                        player.shuffleModeEnabled = saved.shuffleEnabled
                        player.repeatMode = saved.repeatMode
                    } finally {
                        isRestoringQueue = false
                    }
                    future.set(
                        MediaSession.MediaItemsWithStartPosition(
                            resolved.items,
                            resolved.startIndex,
                            saved.positionMs
                        )
                    )
                }
            }
            return future
        }
    }

    companion object {
        const val CMD_QUEUE_CURRENT_FOLDER = "com.roaddeck.aaos.QUEUE_CURRENT_FOLDER"
        const val CMD_RESCAN_STORAGE = "com.roaddeck.aaos.RESCAN_STORAGE"
        const val EXTRA_SCAN_FOLDER_COUNT = "com.roaddeck.aaos.SCAN_FOLDER_COUNT"
        const val EXTRA_SCAN_TRACK_COUNT = "com.roaddeck.aaos.SCAN_TRACK_COUNT"
        private const val SAVE_INTERVAL_MS = 1000L
        private const val MOUNT_RESCAN_DEBOUNCE_MS = 750L
        private val STORAGE_RETRY_DELAYS_MS = longArrayOf(2_000L, 5_000L, 10_000L, 20_000L, 30_000L)
        private val RESUME_RETRY_DELAYS_MS = longArrayOf(1_500L, 2_500L, 4_000L)
    }
}
