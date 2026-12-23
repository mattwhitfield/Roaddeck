package com.roaddeck.aaos.ui

import android.Manifest
import android.annotation.SuppressLint
import android.app.Dialog
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.TextWatcher
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.GridLayout
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.content.ContextCompat
import androidx.documentfile.provider.DocumentFile
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.MediaController
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import androidx.media3.session.SessionToken
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.MoreExecutors
import com.roaddeck.aaos.R
import com.roaddeck.aaos.data.AccentOption
import com.roaddeck.aaos.data.AccentPalette
import com.roaddeck.aaos.data.CoverArtPack
import com.roaddeck.aaos.data.FolderMediaRepository
import com.roaddeck.aaos.data.FolderNode
import com.roaddeck.aaos.data.PlaybackStateStore
import com.roaddeck.aaos.databinding.ActivityMainBinding
import com.roaddeck.aaos.service.RoadDeckLibraryService
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@UnstableApi
class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var stateStore: PlaybackStateStore
    private lateinit var repository: FolderMediaRepository

    private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val mainHandler = Handler(Looper.getMainLooper())

    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var mediaController: MediaController? = null
    private var pendingCoverFolderPath: String? = null
    private var cachedFolderCount: Int = 0
    private var cachedTrackCount: Int = 0
    private var cachedLeafFolders: List<FolderNode> = emptyList()
    private var lastLoadedResumeArtKey: String? = null
    private var lastLoadedMiniArtKey: String? = null

    private val progressRunnable = object : Runnable {
        override fun run() {
            if (!isDestroyed && !isFinishing) {
                updateMiniPlayer()
                if (mediaController?.isPlaying == true) {
                    mainHandler.postDelayed(this, 1000L)
                }
            }
        }
    }

    private val playerListener = object : Player.Listener {
        override fun onIsPlayingChanged(isPlaying: Boolean) {
            mainHandler.removeCallbacks(progressRunnable)
            updateMiniPlayer()
            if (isPlaying) {
                mainHandler.postDelayed(progressRunnable, 1000L)
            } else {
                updateResumeCard()
            }
        }

        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
            updateMiniPlayer()
            updateResumeCard()
        }

        override fun onPlaybackStateChanged(playbackState: Int) {
            updateMiniPlayer()
        }
    }

    private val openFolderLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri: Uri? ->
            if (uri == null) return@registerForActivityResult
            val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION
            try {
                contentResolver.takePersistableUriPermission(uri, flags)
            } catch (_: SecurityException) {
                // Provider may not offer persistable flags on some virtual drives
            }
            stateStore.saveRootTreeUri(uri.toString())
            updateUi()
            triggerServiceRescan(showProgress = true)
            refreshLocalLibraryPreview()
        }

    private val audioPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (granted) {
                triggerServiceRescan(showProgress = true)
                refreshLocalLibraryPreview()
            }
        }

    private val pickCoverImageLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
            val targetPath = pendingCoverFolderPath ?: return@registerForActivityResult
            pendingCoverFolderPath = null
            if (uri == null) return@registerForActivityResult
            try {
                contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            } catch (_: SecurityException) {
                // Non-fatal
            }
            stateStore.saveFolderCoverOverride(targetPath, "uri:$uri")
            triggerServiceRescan()
            lastLoadedResumeArtKey = null
            lastLoadedMiniArtKey = null
            refreshLocalLibraryPreview()
            updateResumeCard()
            updateMiniPlayer()
            Toast.makeText(this, "Custom folder cover saved.", Toast.LENGTH_SHORT).show()
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        // Apply persisted Day / Night / Auto mode before inflating views
        stateStore = PlaybackStateStore(this)
        applyNightMode(stateStore.getThemeMode())

        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        repository = FolderMediaRepository(this)

        binding.btnBackToPlayer.setOnClickListener { finish() }

        binding.btnChooseFolder.setOnClickListener {
            openFolderLauncher.launch(null)
        }

        binding.btnRescan.setOnClickListener {
            triggerServiceRescan(showProgress = true)
            refreshLocalLibraryPreview()
            Toast.makeText(this, "Rescanning internal storage folders…", Toast.LENGTH_SHORT).show()
        }

        binding.btnResumeNow.setOnClickListener {
            val controller = mediaController
            if (controller != null && controller.mediaItemCount > 0) {
                controller.play()
                updateMiniPlayer()
            } else {
                Toast.makeText(this, "Opening RoadDeck in Media Center…", Toast.LENGTH_SHORT).show()
                finish()
            }
        }

        binding.btnPauseAndSave.setOnClickListener {
            mediaController?.pause()
            mainHandler.postDelayed({
                if (!isDestroyed && !isFinishing) {
                    updateResumeCard()
                    updateMiniPlayer()
                }
            }, 150L)
            Toast.makeText(this, "Playback paused and position saved.", Toast.LENGTH_SHORT).show()
        }

        binding.btnClearResume.setOnClickListener {
            stateStore.clearResumeState()
            lastLoadedResumeArtKey = null
            updateResumeCard()
            updateMiniPlayer()
            Toast.makeText(this, "Saved playback position cleared.", Toast.LENGTH_SHORT).show()
        }

        binding.btnThemeNight.setOnClickListener { selectTheme(PlaybackStateStore.THEME_NIGHT) }
        binding.btnThemeDay.setOnClickListener { selectTheme(PlaybackStateStore.THEME_DAY) }
        binding.btnThemeAuto.setOnClickListener { selectTheme(PlaybackStateStore.THEME_AUTO) }

        binding.btnResetAccent.setOnClickListener {
            stateStore.saveAccentColorId(AccentPalette.DEFAULT_ID)
            applySelectedAccent(currentAccent())
            renderAccentChoices()
            renderFolderArtPreviewStrip()
            triggerServiceRescan()
        }

        binding.btnManageFolderArt.setOnClickListener {
            showFolderSelectorOrPicker()
        }

        setupMiniPlayerControls()
        updateThemeSegmentedUi(stateStore.getThemeMode())
        applySelectedAccent(currentAccent())
        renderAccentChoices()
        updateUi()

        ensureAudioPermission()
        connectMediaController()
        refreshLocalLibraryPreview()
    }

    override fun onResume() {
        super.onResume()
        updateUi()
        updateMiniPlayer()
        if (mediaController?.isPlaying == true) {
            mainHandler.removeCallbacks(progressRunnable)
            mainHandler.postDelayed(progressRunnable, 1000L)
        }
    }

    override fun onPause() {
        mainHandler.removeCallbacks(progressRunnable)
        super.onPause()
    }

    override fun onDestroy() {
        mainHandler.removeCallbacks(progressRunnable)
        mediaController?.removeListener(playerListener)
        mediaController = null
        controllerFuture?.let { MediaController.releaseFuture(it) }
        ioScope.cancel()
        super.onDestroy()
    }

    private fun isNightModeActive(): Boolean {
        val uiMode = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        return uiMode == Configuration.UI_MODE_NIGHT_YES
    }

    private fun currentAccent(): AccentOption =
        AccentPalette.resolve(stateStore.getAccentColorId(), stateStore.getCustomAccentHex())

    private fun applyNightMode(mode: String) {
        val delegateMode = when (mode) {
            PlaybackStateStore.THEME_DAY -> AppCompatDelegate.MODE_NIGHT_NO
            PlaybackStateStore.THEME_AUTO -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
            else -> AppCompatDelegate.MODE_NIGHT_YES
        }
        if (AppCompatDelegate.getDefaultNightMode() != delegateMode) {
            AppCompatDelegate.setDefaultNightMode(delegateMode)
        }
    }

    private fun selectTheme(mode: String) {
        if (stateStore.getThemeMode() == mode) return
        stateStore.saveThemeMode(mode)
        updateThemeSegmentedUi(mode)
        applyNightMode(mode)
    }

    private fun updateThemeSegmentedUi(activeMode: String) {
        val activeBg = ContextCompat.getColor(this, R.color.rd_segmented_active)
        val activeText = ContextCompat.getColor(this, R.color.rd_text_primary)
        val inactiveText = ContextCompat.getColor(this, R.color.rd_text_secondary)

        val entries = listOf(
            binding.btnThemeNight to PlaybackStateStore.THEME_NIGHT,
            binding.btnThemeDay to PlaybackStateStore.THEME_DAY,
            binding.btnThemeAuto to PlaybackStateStore.THEME_AUTO
        )
        for ((button, mode) in entries) {
            val selected = mode == activeMode
            button.backgroundTintList = ColorStateList.valueOf(if (selected) activeBg else Color.TRANSPARENT)
            button.setTextColor(if (selected) activeText else inactiveText)
            button.iconTint = ColorStateList.valueOf(if (selected) activeText else inactiveText)
            button.elevation = if (selected) dp(2).toFloat() else 0f
        }
    }

    private fun ensureAudioPermission() {
        val permission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            Manifest.permission.READ_MEDIA_AUDIO
        } else {
            Manifest.permission.READ_EXTERNAL_STORAGE
        }
        if (ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED) {
            audioPermissionLauncher.launch(permission)
        }
    }

    private fun connectMediaController() {
        val token = SessionToken(this, ComponentName(this, RoadDeckLibraryService::class.java))
        val future = MediaController.Builder(this, token).buildAsync()
        controllerFuture = future
        future.addListener({
            if (isDestroyed || isFinishing) return@addListener
            try {
                val controller = future.get()
                mediaController = controller
                controller.addListener(playerListener)
                updateMiniPlayer()
                updateResumeCard()
                if (controller.isPlaying) {
                    mainHandler.removeCallbacks(progressRunnable)
                    mainHandler.postDelayed(progressRunnable, 1000L)
                }
            } catch (_: Exception) {
                // Service may not be active yet
            }
        }, ContextCompat.getMainExecutor(this))
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun setupMiniPlayerControls() {
        binding.btnMiniPrev.setOnClickListener {
            mediaController?.seekToPreviousMediaItem()
            updateMiniPlayer()
        }
        binding.btnMiniNext.setOnClickListener {
            mediaController?.seekToNextMediaItem()
            updateMiniPlayer()
        }
        binding.btnMiniPlayPause.setOnClickListener {
            val controller = mediaController ?: return@setOnClickListener
            if (controller.isPlaying) {
                controller.pause()
            } else if (controller.mediaItemCount > 0) {
                controller.play()
            }
            updateMiniPlayer()
        }
        binding.miniProgressTrack.setOnTouchListener { view, event ->
            if (event.action == MotionEvent.ACTION_UP || event.action == MotionEvent.ACTION_DOWN) {
                val controller = mediaController
                val dur = controller?.duration ?: 0L
                if (controller != null && dur > 0L && view.width > 0) {
                    val ratio = (event.x / view.width.toFloat()).coerceIn(0f, 1f)
                    controller.seekTo((ratio * dur).toLong())
                    updateMiniPlayer()
                }
            }
            true
        }
    }

    private fun triggerServiceRescan(showProgress: Boolean = false) {
        if (showProgress) {
            binding.scanProgress.visibility = View.VISIBLE
            binding.txtScanStatus.setText(R.string.scan_running)
        }
        val future = controllerFuture ?: run {
            if (showProgress) showScanFailure()
            return
        }
        future.addListener({
            try {
                val controller = future.get()
                val scanFuture = controller.sendCustomCommand(
                    SessionCommand(RoadDeckLibraryService.CMD_RESCAN_STORAGE, Bundle.EMPTY),
                    Bundle.EMPTY
                )
                scanFuture.addListener({
                    try {
                        val result = scanFuture.get()
                        val folders = result.extras.getInt(RoadDeckLibraryService.EXTRA_SCAN_FOLDER_COUNT, -1)
                        val tracks = result.extras.getInt(RoadDeckLibraryService.EXTRA_SCAN_TRACK_COUNT, -1)
                        runOnUiThread {
                            if (isDestroyed || isFinishing) return@runOnUiThread
                            if (folders >= 0 && tracks >= 0) {
                                cachedFolderCount = folders
                                cachedTrackCount = tracks
                                updateFolderMeta()
                            }
                            if (showProgress) {
                                binding.scanProgress.visibility = View.GONE
                                if (result.resultCode != SessionResult.RESULT_SUCCESS || tracks < 0) {
                                    showScanFailure()
                                } else if (tracks == 0) {
                                    binding.txtScanStatus.setText(R.string.scan_empty)
                                } else {
                                    binding.txtScanStatus.text = getString(
                                        R.string.scan_complete,
                                        folders,
                                        tracks
                                    )
                                }
                            }
                        }
                    } catch (_: Exception) {
                        if (showProgress) runOnUiThread { showScanFailure() }
                    }
                }, MoreExecutors.directExecutor())
            } catch (_: Exception) {
                if (showProgress) runOnUiThread { showScanFailure() }
            }
        }, MoreExecutors.directExecutor())
    }

    private fun showScanFailure() {
        if (isDestroyed || isFinishing) return
        binding.scanProgress.visibility = View.GONE
        binding.txtScanStatus.setText(R.string.scan_failed)
    }

    private fun refreshLocalLibraryPreview() {
        val rootUri = stateStore.getRootTreeUri()
        ioScope.launch {
            val (folders, tracks) = repository.scan(rootUri)
            val leaves = repository.getLeafFolders()
            withContext(Dispatchers.Main) {
                if (isDestroyed || isFinishing) return@withContext
                cachedFolderCount = folders
                cachedTrackCount = tracks
                cachedLeafFolders = leaves
                updateFolderMeta()
                renderFolderArtPreviewStrip()
                updateResumeCard()
                updateMiniPlayer()
            }
        }
    }

    private fun updateUi() {
        val savedUriStr = stateStore.getRootTreeUri()
        if (savedUriStr != null) {
            val doc = DocumentFile.fromTreeUri(this, Uri.parse(savedUriStr))
            val label = doc?.name ?: savedUriStr
            binding.txtFolderStatus.text = label
            if (binding.scanProgress.visibility != View.VISIBLE) {
                binding.txtScanStatus.setText(R.string.scan_selected)
            }
        } else {
            binding.txtFolderStatus.text = getString(R.string.status_no_folder)
            binding.txtScanStatus.setText(R.string.scan_idle)
        }
        updateFolderMeta()
        updateResumeCard()
    }

    private fun updateFolderMeta() {
        val sourceLabel = if (stateStore.getRootTreeUri() != null) {
            "Local device folder"
        } else {
            "Device MediaStore library"
        }
        binding.txtFolderMeta.text = if (cachedTrackCount > 0 || cachedFolderCount > 0) {
            "$sourceLabel · $cachedFolderCount folders · $cachedTrackCount tracks"
        } else {
            getString(R.string.status_no_folder_detail)
        }
    }

    private fun updateResumeCard() {
        val resume = stateStore.loadResumeState()
        if (resume != null && !resume.currentTitle.isNullOrBlank()) {
            val posFormatted = formatMs(resume.positionMs)
            val durFormatted = if (resume.durationMs > 0) formatMs(resume.durationMs) else "--:--"
            val folderLabel = resume.currentFolder?.takeIf { it.isNotBlank() } ?: "Root folder"
            val artistLabel = resume.currentArtist?.takeIf { it.isNotBlank() } ?: "Local Audio"

            binding.txtResumeTitle.text = resume.currentTitle
            binding.txtResumeSubtitle.text = "$artistLabel · $folderLabel"
            binding.txtResumeSubtitle.visibility = View.VISIBLE
            binding.txtResumeStatus.text = "$posFormatted / $durFormatted · ${resume.queueMediaIds.size} in queue"
            binding.dividerResumeActions.visibility = View.VISIBLE
            binding.layoutResumeActions.visibility = View.VISIBLE

            val artKey = "${resume.currentMediaId}|${stateStore.getFolderCoverOverride(resume.currentFolder.orEmpty())}"
            if (artKey != lastLoadedResumeArtKey) {
                lastLoadedResumeArtKey = artKey
                loadArtworkAsync(
                    mediaId = resume.currentMediaId,
                    folderPath = resume.currentFolder,
                    targetImage = binding.imgResumeArt,
                    placeholder = binding.imgResumePlaceholder
                )
            }
        } else {
            binding.txtResumeTitle.text = "No saved track yet"
            binding.txtResumeSubtitle.visibility = View.GONE
            binding.txtResumeStatus.text = getString(R.string.status_no_resume)
            binding.dividerResumeActions.visibility = View.GONE
            binding.layoutResumeActions.visibility = View.GONE
            binding.imgResumeArt.visibility = View.GONE
            binding.imgResumePlaceholder.visibility = View.VISIBLE
            lastLoadedResumeArtKey = null
        }
    }

    private fun updateMiniPlayer() {
        val controller = mediaController
        val activeItem = controller?.currentMediaItem
        val resume = stateStore.loadResumeState()

        val title = activeItem?.mediaMetadata?.title?.toString()
            ?: resume?.currentTitle
        val artist = activeItem?.mediaMetadata?.artist?.toString()
            ?: resume?.currentArtist
            ?: "Local Audio"

        if (title.isNullOrBlank()) {
            binding.layoutMiniPlayer.visibility = View.GONE
            return
        }

        binding.layoutMiniPlayer.visibility = View.VISIBLE
        binding.txtMiniTitle.text = title

        val isPlaying = controller?.isPlaying == true
        val posMs = if (activeItem != null && controller != null) {
            controller.currentPosition.coerceAtLeast(0L)
        } else {
            resume?.positionMs ?: 0L
        }
        val durMs = if (activeItem != null && controller != null && controller.duration > 0L) {
            controller.duration
        } else {
            resume?.durationMs ?: 0L
        }

        binding.txtMiniSubtitle.text = "$artist · ${formatMs(posMs)} / ${if (durMs > 0) formatMs(durMs) else "--:--"}"
        binding.imgMiniPlayPause.setImageResource(if (isPlaying) R.drawable.ic_pause else R.drawable.ic_play)

        val ratio = if (durMs > 0L) (posMs.toFloat() / durMs.toFloat()).coerceIn(0f, 1f) else 0f
        binding.miniProgressTrack.post {
            val width = binding.miniProgressTrack.width
            if (width > 0) {
                val params = binding.miniProgressFill.layoutParams
                params.width = (width * ratio).toInt()
                binding.miniProgressFill.layoutParams = params
            }
        }

        val mediaId = activeItem?.mediaId ?: resume?.currentMediaId
        val artBytes = activeItem?.mediaMetadata?.artworkData
        val folderPath = resume?.currentFolder
        val artKey = "${mediaId ?: title}|${artBytes?.size ?: 0}|${stateStore.getFolderCoverOverride(folderPath.orEmpty())}"
        if (artKey != lastLoadedMiniArtKey) {
            lastLoadedMiniArtKey = artKey
            if (artBytes != null && artBytes.isNotEmpty()) {
                ioScope.launch {
                    val bmp = BitmapFactory.decodeByteArray(artBytes, 0, artBytes.size)
                    withContext(Dispatchers.Main) {
                        if (isDestroyed || isFinishing || lastLoadedMiniArtKey != artKey) return@withContext
                        if (bmp != null) {
                            binding.imgMiniArt.setImageBitmap(bmp)
                            binding.imgMiniArt.visibility = View.VISIBLE
                            binding.imgMiniPlaceholder.visibility = View.GONE
                        }
                    }
                }
            } else {
                loadArtworkAsync(
                    mediaId = mediaId,
                    folderPath = folderPath,
                    targetImage = binding.imgMiniArt,
                    placeholder = binding.imgMiniPlaceholder
                )
            }
        }
    }

    private fun loadArtworkAsync(
        mediaId: String?,
        folderPath: String?,
        targetImage: ImageView,
        placeholder: ImageView
    ) {
        val overrides = stateStore.getAllFolderCoverOverrides()
        ioScope.launch {
            val bytes = when {
                mediaId != null -> repository.getTrack(mediaId)?.let {
                    repository.loadArtworkBytes(it, overrides)
                }
                !folderPath.isNullOrBlank() -> CoverArtPack.deterministicBytesFor(folderPath)
                else -> null
            }
            val bmp = bytes?.let { BitmapFactory.decodeByteArray(it, 0, it.size) }
            withContext(Dispatchers.Main) {
                if (isDestroyed || isFinishing) return@withContext
                if (bmp != null) {
                    targetImage.setImageBitmap(bmp)
                    targetImage.visibility = View.VISIBLE
                    placeholder.visibility = View.GONE
                } else {
                    targetImage.visibility = View.GONE
                    placeholder.visibility = View.VISIBLE
                }
            }
        }
    }

    private fun renderAccentChoices() {
        val container = binding.accentOptionsContainer
        container.removeAllViews()

        val selectedAccent = currentAccent()
        val isNight = isNightModeActive()
        val screenWidthDp = resources.configuration.screenWidthDp
        val columns = if (screenWidthDp >= 900) 4 else if (screenWidthDp >= 600) 3 else 2

        val textPrimary = ContextCompat.getColor(this, R.color.rd_text_primary)
        val textMuted = ContextCompat.getColor(this, R.color.rd_text_muted)
        val borderColor = ContextCompat.getColor(this, R.color.rd_border)
        val surfaceColor = ContextCompat.getColor(this, R.color.rd_surface)

        val entries: List<AccentOption> = AccentPalette.options + AccentOption(
            id = AccentPalette.CUSTOM_ID,
            label = "Custom",
            colorHex = if (selectedAccent.id == AccentPalette.CUSTOM_ID) selectedAccent.colorHex else "#018AFD",
            onAccentHex = "#FFFFFF"
        )

        val rows = entries.chunked(columns)
        for ((rowIdx, rowItems) in rows.withIndex()) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    if (rowIdx > 0) topMargin = dp(10)
                }
            }

            for (colIdx in 0 until columns) {
                if (colIdx >= rowItems.size) {
                    row.addView(View(this).apply {
                        layoutParams = LinearLayout.LayoutParams(0, 1, 1f).apply {
                            if (colIdx > 0) marginStart = dp(10)
                        }
                    })
                    continue
                }

                val option = rowItems[colIdx]
                val isCustomTile = option.id == AccentPalette.CUSTOM_ID
                val isSelected = if (isCustomTile) {
                    selectedAccent.id == AccentPalette.CUSTOM_ID
                } else {
                    selectedAccent.id == option.id || selectedAccent.colorHex.equals(option.colorHex, ignoreCase = true)
                }

                val chip = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    minimumHeight = dp(56)
                    setPadding(dp(14), dp(8), dp(14), dp(8))
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                        if (colIdx > 0) marginStart = dp(10)
                    }
                    background = GradientDrawable().apply {
                        cornerRadius = dp(12).toFloat()
                        setColor(if (isSelected) AccentPalette.softColor(selectedAccent.colorInt, if (isNight) 38 else 28) else surfaceColor)
                        setStroke(
                            if (isSelected) dp(2) else dp(1),
                            if (isSelected) selectedAccent.colorInt else borderColor
                        )
                    }
                    isClickable = true
                    isFocusable = true
                    setOnClickListener {
                        if (isCustomTile) {
                            showCustomAccentDialog()
                        } else {
                            stateStore.saveAccentColorId(option.id)
                            applySelectedAccent(option)
                            renderAccentChoices()
                            renderFolderArtPreviewStrip()
                            triggerServiceRescan()
                        }
                    }
                }

                val swatchContainer = FrameLayout(this).apply {
                    layoutParams = LinearLayout.LayoutParams(dp(28), dp(28)).apply {
                        marginEnd = dp(12)
                    }
                    background = if (isCustomTile && !isSelected) {
                        GradientDrawable(
                            GradientDrawable.Orientation.TL_BR,
                            intArrayOf(
                                Color.parseColor("#018AFD"),
                                Color.parseColor("#10B981"),
                                Color.parseColor("#E8922D"),
                                Color.parseColor("#F97352"),
                                Color.parseColor("#8B7AF5")
                            )
                        ).apply { shape = GradientDrawable.OVAL }
                    } else {
                        GradientDrawable().apply {
                            shape = GradientDrawable.OVAL
                            setColor(option.colorInt)
                            setStroke(dp(1), Color.argb(40, 255, 255, 255))
                        }
                    }
                }

                if (isSelected) {
                    val check = ImageView(this).apply {
                        layoutParams = FrameLayout.LayoutParams(dp(16), dp(16), Gravity.CENTER)
                        setImageResource(R.drawable.ic_check)
                        imageTintList = ColorStateList.valueOf(selectedAccent.onAccentInt)
                    }
                    swatchContainer.addView(check)
                }

                val textCol = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                }

                textCol.addView(TextView(this).apply {
                    text = option.label
                    setTextColor(textPrimary)
                    textSize = 14f
                    paint.isFakeBoldText = true
                    maxLines = 1
                })

                val subtitleText = when {
                    option.isDefault -> "Default"
                    isCustomTile -> if (isSelected) selectedAccent.colorHex else "Pick hex"
                    else -> option.colorHex
                }
                textCol.addView(TextView(this).apply {
                    text = subtitleText
                    setTextColor(textMuted)
                    textSize = 11f
                    maxLines = 1
                })

                chip.addView(swatchContainer)
                chip.addView(textCol)
                row.addView(chip)
            }

            container.addView(row)
        }
    }

    private fun applySelectedAccent(option: AccentOption) {
        val colorInt = option.colorInt
        val onAccentInt = option.onAccentInt
        val inkInt = AccentPalette.readableInk(colorInt, isNightModeActive())
        val softInt = AccentPalette.softColor(colorInt, 36)

        binding.viewHeaderAccentBar.setBackgroundColor(colorInt)
        binding.btnChooseFolder.backgroundTintList = ColorStateList.valueOf(colorInt)
        binding.btnChooseFolder.setTextColor(onAccentInt)
        binding.btnChooseFolder.iconTint = ColorStateList.valueOf(onAccentInt)

        binding.btnResumeNow.backgroundTintList = ColorStateList.valueOf(colorInt)
        binding.btnResumeNow.setTextColor(onAccentInt)
        binding.btnResumeNow.iconTint = ColorStateList.valueOf(onAccentInt)

        binding.btnMiniPlayPause.setCardBackgroundColor(colorInt)
        binding.imgMiniPlayPause.imageTintList = ColorStateList.valueOf(onAccentInt)
        binding.miniProgressFill.setBackgroundColor(colorInt)

        binding.badgeSourceIcon.background = GradientDrawable().apply {
            cornerRadius = dp(14).toFloat()
            setColor(softInt)
        }
        binding.imgSourceIcon.imageTintList = ColorStateList.valueOf(inkInt)
        binding.scanProgress.indeterminateTintList = ColorStateList.valueOf(colorInt)

        binding.txtAccentStatus.text = if (option.isDefault) {
            "${option.label} (Default · ${option.colorHex})"
        } else {
            "${option.label} (${option.colorHex})"
        }
        binding.txtAccentStatus.setTextColor(inkInt)
        binding.btnResetAccent.setTextColor(inkInt)
        binding.btnResetAccent.visibility = if (option.colorHex.equals(AccentPalette.DEFAULT_HEX, ignoreCase = true)) {
            View.GONE
        } else {
            View.VISIBLE
        }
    }

    private fun showCustomAccentDialog() {
        val dialog = Dialog(this)
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE)
        val view = layoutInflater.inflate(R.layout.dialog_custom_accent, null)
        dialog.setContentView(view)
        dialog.window?.apply {
            setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
            val width = (resources.displayMetrics.widthPixels * 0.85f).toInt().coerceAtMost(dp(460))
            setLayout(width, ViewGroup.LayoutParams.WRAP_CONTENT)
        }

        val preview = view.findViewById<View>(R.id.viewCustomColorPreview)
        val editHex = view.findViewById<EditText>(R.id.editCustomHex)
        val errorText = view.findViewById<TextView>(R.id.txtCustomHexError)
        val btnCancel = view.findViewById<MaterialButton>(R.id.btnCustomCancel)
        val btnApply = view.findViewById<MaterialButton>(R.id.btnCustomApply)

        val current = currentAccent()
        editHex.setText(current.colorHex)
        editHex.setSelection(editHex.text.length)

        fun updatePreview(hexStr: String) {
            val normalized = AccentPalette.normalizeHex(hexStr)
            if (normalized != null) {
                val color = Color.parseColor(normalized)
                preview.background = GradientDrawable().apply {
                    cornerRadius = dp(12).toFloat()
                    setColor(color)
                    setStroke(dp(1), ContextCompat.getColor(this@MainActivity, R.color.rd_border))
                }
                errorText.visibility = View.GONE
            }
        }
        updatePreview(current.colorHex)

        editHex.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) {
                updatePreview(s?.toString().orEmpty())
            }
        })

        btnCancel.setOnClickListener { dialog.dismiss() }
        btnApply.setOnClickListener {
            val normalized = AccentPalette.normalizeHex(editHex.text?.toString().orEmpty())
            if (normalized == null) {
                errorText.visibility = View.VISIBLE
                return@setOnClickListener
            }
            stateStore.saveCustomAccentHex(normalized)
            stateStore.saveAccentColorId(AccentPalette.CUSTOM_ID)
            applySelectedAccent(currentAccent())
            renderAccentChoices()
            renderFolderArtPreviewStrip()
            triggerServiceRescan()
            dialog.dismiss()
        }
        dialog.show()
    }

    private fun renderFolderArtPreviewStrip() {
        val container = binding.folderArtPreviewContainer
        container.removeAllViews()

        val accentInt = currentAccent().colorInt
        val overrides = stateStore.getAllFolderCoverOverrides()
        val leaves = cachedLeafFolders
        val borderColor = ContextCompat.getColor(this, R.color.rd_border)
        val textPrimary = ContextCompat.getColor(this, R.color.rd_text_primary)
        val textMuted = ContextCompat.getColor(this, R.color.rd_text_muted)

        fun addTile(label: String, subtitle: String, bytes: ByteArray, onClick: (() -> Unit)?) {
            val tile = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(dp(118), LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                    marginEnd = dp(12)
                }
                isClickable = onClick != null
                isFocusable = onClick != null
                if (onClick != null) setOnClickListener { onClick() }
            }

            val card = MaterialCardView(this).apply {
                layoutParams = LinearLayout.LayoutParams(dp(118), dp(118))
                radius = dp(14).toFloat()
                cardElevation = 0f
                strokeWidth = dp(1)
                strokeColor = borderColor
            }
            val img = ImageView(this).apply {
                layoutParams = FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )
                scaleType = ImageView.ScaleType.CENTER_CROP
            }
            val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            if (bmp != null) img.setImageBitmap(bmp)
            card.addView(img)
            tile.addView(card)

            tile.addView(TextView(this).apply {
                text = label
                setTextColor(textPrimary)
                textSize = 13f
                paint.isFakeBoldText = true
                maxLines = 1
                ellipsize = android.text.TextUtils.TruncateAt.END
                setPadding(dp(2), dp(8), dp(2), 0)
            })
            tile.addView(TextView(this).apply {
                text = subtitle
                setTextColor(textMuted)
                textSize = 11f
                maxLines = 1
                ellipsize = android.text.TextUtils.TruncateAt.END
                setPadding(dp(2), dp(1), dp(2), 0)
            })
            container.addView(tile)
        }

        // First tile: Parent Folder style preview (always matches active accent color)
        ioScope.launch {
            val folderIconBytes = CoverArtPack.renderFolderWaveformBytes(accentInt)
            val leafTiles = leaves.take(12).map { node ->
                val artBytes = repository.loadFolderArtworkBytes(node, accentInt, overrides)
                val sub = when {
                    overrides.containsKey(node.path) -> "Custom cover"
                    node.coverUri != null -> "Folder artwork"
                    else -> CoverArtPack.deterministicPresetFor(node.path).name
                }
                Triple(node, sub, artBytes)
            }
            withContext(Dispatchers.Main) {
                if (isDestroyed || isFinishing) return@withContext
                container.removeAllViews()
                addTile("Subfolders", "Parent folder icon", folderIconBytes, null)
                for ((node, sub, bytes) in leafTiles) {
                    addTile(node.name, sub, bytes) {
                        showVisualCoverPickerDialog(node.path, node.name)
                    }
                }
            }
        }
    }

    private fun showFolderSelectorOrPicker() {
        val leafFolders = cachedLeafFolders
        if (leafFolders.isEmpty()) {
            ioScope.launch {
                repository.scan(stateStore.getRootTreeUri())
                val scanned = repository.getLeafFolders()
                withContext(Dispatchers.Main) {
                    if (isDestroyed || isFinishing) return@withContext
                    cachedLeafFolders = scanned
                    if (scanned.isEmpty()) {
                        Toast.makeText(
                            this@MainActivity,
                            "Select a music folder with audio tracks first.",
                            Toast.LENGTH_SHORT
                        ).show()
                    } else {
                        showFolderSelectorDialog(scanned)
                    }
                }
            }
        } else if (leafFolders.size == 1) {
            showVisualCoverPickerDialog(leafFolders.first().path, leafFolders.first().name)
        } else {
            showFolderSelectorDialog(leafFolders)
        }
    }

    private fun showFolderSelectorDialog(leafFolders: List<FolderNode>) {
        val names = leafFolders.map { it.path.ifBlank { it.name } }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("Choose Folder")
            .setItems(names) { _, which ->
                showVisualCoverPickerDialog(leafFolders[which].path, leafFolders[which].name)
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun showVisualCoverPickerDialog(folderPath: String, folderName: String) {
        val dialog = Dialog(this)
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE)
        val view = layoutInflater.inflate(R.layout.dialog_cover_art_picker, null)
        dialog.setContentView(view)
        dialog.window?.apply {
            setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
            val width = (resources.displayMetrics.widthPixels * 0.90f).toInt().coerceAtMost(dp(820))
            setLayout(width, ViewGroup.LayoutParams.WRAP_CONTENT)
        }

        val txtTitle = view.findViewById<TextView>(R.id.txtPickerTitle)
        val btnClose = view.findViewById<ImageButton>(R.id.btnPickerClose)
        val btnUpload = view.findViewById<MaterialButton>(R.id.btnPickerUpload)
        val btnAuto = view.findViewById<MaterialButton>(R.id.btnPickerAuto)
        val grid = view.findViewById<GridLayout>(R.id.gridCoverPresets)

        txtTitle.text = "Cover art for $folderName"
        val accent = currentAccent()
        btnUpload.backgroundTintList = ColorStateList.valueOf(accent.colorInt)
        btnUpload.setTextColor(accent.onAccentInt)
        btnUpload.iconTint = ColorStateList.valueOf(accent.onAccentInt)

        btnClose.setOnClickListener { dialog.dismiss() }
        btnUpload.setOnClickListener {
            pendingCoverFolderPath = folderPath
            dialog.dismiss()
            pickCoverImageLauncher.launch(arrayOf("image/*"))
        }
        btnAuto.setOnClickListener {
            stateStore.saveFolderCoverOverride(folderPath, null)
            lastLoadedResumeArtKey = null
            lastLoadedMiniArtKey = null
            triggerServiceRescan()
            renderFolderArtPreviewStrip()
            updateResumeCard()
            updateMiniPlayer()
            Toast.makeText(this, "Reset $folderName to automatic cover.", Toast.LENGTH_SHORT).show()
            dialog.dismiss()
        }

        val autoPreset = CoverArtPack.deterministicPresetFor(folderPath)
        val currentOverride = stateStore.getFolderCoverOverride(folderPath)
        val selectedPresetId = when {
            currentOverride?.startsWith("preset:") == true -> currentOverride.removePrefix("preset:")
            currentOverride == null -> autoPreset.id
            else -> null
        }

        val screenWidthDp = resources.configuration.screenWidthDp
        val columns = if (screenWidthDp >= 900) 5 else if (screenWidthDp >= 600) 4 else 2
        grid.columnCount = columns

        val textPrimary = ContextCompat.getColor(this, R.color.rd_text_primary)
        val textMuted = ContextCompat.getColor(this, R.color.rd_text_muted)

        val tileSizePx = run {
            val modalWidth = (resources.displayMetrics.widthPixels * 0.90f).toInt().coerceAtMost(dp(820))
            val inner = modalWidth - dp(36)
            ((inner / columns) - dp(12)).coerceAtLeast(dp(110))
        }

        ioScope.launch {
            val rendered = CoverArtPack.presets.map { preset ->
                val bmp = CoverArtPack.renderPresetBitmap(preset.id)
                preset to bmp
            }
            withContext(Dispatchers.Main) {
                if (!dialog.isShowing || isDestroyed || isFinishing) return@withContext
                grid.removeAllViews()
                for ((preset, bmp) in rendered) {
                    val isSelected = preset.id == selectedPresetId
                    val isAuto = preset.id == autoPreset.id

                    val cell = LinearLayout(this@MainActivity).apply {
                        orientation = LinearLayout.VERTICAL
                        setPadding(dp(6), dp(6), dp(6), dp(8))
                        layoutParams = GridLayout.LayoutParams().apply {
                            width = tileSizePx + dp(12)
                            setMargins(dp(4), dp(4), dp(4), dp(4))
                        }
                        background = GradientDrawable().apply {
                            cornerRadius = dp(12).toFloat()
                            setColor(if (isSelected) AccentPalette.softColor(accent.colorInt, 36) else Color.TRANSPARENT)
                            setStroke(
                                if (isSelected) dp(2) else 0,
                                if (isSelected) accent.colorInt else Color.TRANSPARENT
                            )
                        }
                        isClickable = true
                        isFocusable = true
                        setOnClickListener {
                            stateStore.saveFolderCoverOverride(folderPath, "preset:${preset.id}")
                            lastLoadedResumeArtKey = null
                            lastLoadedMiniArtKey = null
                            triggerServiceRescan()
                            renderFolderArtPreviewStrip()
                            updateResumeCard()
                            updateMiniPlayer()
                            Toast.makeText(
                                this@MainActivity,
                                "Set $folderName cover to ${preset.name}.",
                                Toast.LENGTH_SHORT
                            ).show()
                            dialog.dismiss()
                        }
                    }

                    val artFrame = FrameLayout(this@MainActivity).apply {
                        layoutParams = LinearLayout.LayoutParams(tileSizePx, tileSizePx)
                    }
                    val card = MaterialCardView(this@MainActivity).apply {
                        layoutParams = FrameLayout.LayoutParams(
                            FrameLayout.LayoutParams.MATCH_PARENT,
                            FrameLayout.LayoutParams.MATCH_PARENT
                        )
                        radius = dp(10).toFloat()
                        cardElevation = 0f
                    }
                    val img = ImageView(this@MainActivity).apply {
                        layoutParams = FrameLayout.LayoutParams(
                            FrameLayout.LayoutParams.MATCH_PARENT,
                            FrameLayout.LayoutParams.MATCH_PARENT
                        )
                        scaleType = ImageView.ScaleType.CENTER_CROP
                        setImageBitmap(bmp)
                    }
                    card.addView(img)
                    artFrame.addView(card)

                    if (isSelected) {
                        val badge = FrameLayout(this@MainActivity).apply {
                            layoutParams = FrameLayout.LayoutParams(dp(28), dp(28), Gravity.TOP or Gravity.END).apply {
                                setMargins(dp(8), dp(8), dp(8), dp(8))
                            }
                            background = GradientDrawable().apply {
                                shape = GradientDrawable.OVAL
                                setColor(accent.colorInt)
                            }
                        }
                        badge.addView(ImageView(this@MainActivity).apply {
                            layoutParams = FrameLayout.LayoutParams(dp(16), dp(16), Gravity.CENTER)
                            setImageResource(R.drawable.ic_check)
                            imageTintList = ColorStateList.valueOf(accent.onAccentInt)
                        })
                        artFrame.addView(badge)
                    }

                    val metaRow = LinearLayout(this@MainActivity).apply {
                        orientation = LinearLayout.HORIZONTAL
                        gravity = Gravity.CENTER_VERTICAL
                        setPadding(dp(2), dp(6), dp(2), 0)
                    }
                    metaRow.addView(TextView(this@MainActivity).apply {
                        text = preset.name
                        setTextColor(textPrimary)
                        textSize = 12f
                        paint.isFakeBoldText = true
                        maxLines = 1
                        ellipsize = android.text.TextUtils.TruncateAt.END
                        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                    })
                    if (isAuto) {
                        metaRow.addView(TextView(this@MainActivity).apply {
                            text = "Auto"
                            setTextColor(textMuted)
                            textSize = 10f
                            setPadding(dp(4), 0, 0, 0)
                        })
                    }

                    cell.addView(artFrame)
                    cell.addView(metaRow)
                    grid.addView(cell)
                }
            }
        }

        dialog.show()
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).toInt()

    private fun formatMs(ms: Long): String {
        val totalSec = (ms / 1000L).coerceAtLeast(0L)
        val mins = totalSec / 60
        val secs = totalSec % 60
        return String.format("%d:%02d", mins, secs)
    }
}
