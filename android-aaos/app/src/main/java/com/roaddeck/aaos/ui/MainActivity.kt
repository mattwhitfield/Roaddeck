package com.roaddeck.aaos.ui

import android.Manifest
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.documentfile.provider.DocumentFile
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.MediaController
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.MoreExecutors
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AlertDialog
import com.roaddeck.aaos.data.AccentOption
import com.roaddeck.aaos.data.AccentPalette
import com.roaddeck.aaos.data.CoverArtPack
import com.roaddeck.aaos.data.FolderMediaRepository
import com.roaddeck.aaos.data.PlaybackStateStore
import com.roaddeck.aaos.databinding.ActivityMainBinding
import com.roaddeck.aaos.service.RoadDeckLibraryService

@UnstableApi
class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var stateStore: PlaybackStateStore
    private lateinit var repository: FolderMediaRepository
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var pendingCoverFolderPath: String? = null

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
        }

    private val audioPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (granted) {
                triggerServiceRescan(showProgress = true)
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
            Toast.makeText(this, "Custom folder cover saved.", Toast.LENGTH_SHORT).show()
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        stateStore = PlaybackStateStore(this)
        repository = FolderMediaRepository(this)

        binding.btnBackToPlayer.setOnClickListener { finish() }

        binding.btnChooseFolder.setOnClickListener {
            openFolderLauncher.launch(null)
        }

        binding.btnRescan.setOnClickListener {
            triggerServiceRescan(showProgress = true)
            Toast.makeText(this, "Rescanning internal storage folders…", Toast.LENGTH_SHORT).show()
        }

        binding.btnClearResume.setOnClickListener {
            stateStore.clearResumeState()
            updateUi()
            Toast.makeText(this, "Saved playback position cleared.", Toast.LENGTH_SHORT).show()
        }

        binding.btnManageFolderArt.setOnClickListener {
            showFolderArtDialog()
        }

        ensureAudioPermission()
        connectMediaController()
        renderAccentChoices()
        applySelectedAccent(AccentPalette.byId(stateStore.getAccentColorId()))
        updateUi()
    }

    override fun onResume() {
        super.onResume()
        updateUi()
    }

    override fun onDestroy() {
        controllerFuture?.let { MediaController.releaseFuture(it) }
        super.onDestroy()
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
        controllerFuture = MediaController.Builder(this, token).buildAsync()
    }

    private fun triggerServiceRescan(showProgress: Boolean = false) {
        if (showProgress) {
            binding.scanProgress.visibility = android.view.View.VISIBLE
            binding.txtScanStatus.setText(com.roaddeck.aaos.R.string.scan_running)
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
                        if (showProgress) {
                            runOnUiThread {
                                binding.scanProgress.visibility = android.view.View.GONE
                                if (result.resultCode != androidx.media3.session.SessionResult.RESULT_SUCCESS || tracks < 0) {
                                    showScanFailure()
                                } else if (tracks == 0) {
                                    binding.txtScanStatus.setText(com.roaddeck.aaos.R.string.scan_empty)
                                } else {
                                    binding.txtScanStatus.text = getString(
                                        com.roaddeck.aaos.R.string.scan_complete,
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
        binding.scanProgress.visibility = android.view.View.GONE
        binding.txtScanStatus.setText(com.roaddeck.aaos.R.string.scan_failed)
    }

    private fun updateUi() {
        val savedUriStr = stateStore.getRootTreeUri()
        if (savedUriStr != null) {
            val doc = DocumentFile.fromTreeUri(this, Uri.parse(savedUriStr))
            val label = doc?.name ?: savedUriStr
            binding.txtFolderStatus.text = "Selected: $label"
            if (binding.scanProgress.visibility != android.view.View.VISIBLE) {
                binding.txtScanStatus.setText(com.roaddeck.aaos.R.string.scan_selected)
            }
        } else {
            binding.txtFolderStatus.text = getString(com.roaddeck.aaos.R.string.status_no_folder)
            binding.txtScanStatus.setText(com.roaddeck.aaos.R.string.scan_idle)
        }

        val resume = stateStore.loadResumeState()
        if (resume != null && !resume.currentTitle.isNullOrBlank()) {
            val posFormatted = formatMs(resume.positionMs)
            val durFormatted = if (resume.durationMs > 0) formatMs(resume.durationMs) else "--:--"
            val folderLabel = resume.currentFolder?.takeIf { it.isNotBlank() } ?: "Root"
            binding.txtResumeStatus.text =
                "${resume.currentTitle} — $posFormatted / $durFormatted\nFolder: $folderLabel · ${resume.queueMediaIds.size} queued"
        } else {
            binding.txtResumeStatus.text = getString(com.roaddeck.aaos.R.string.status_no_resume)
        }
    }

    private fun renderAccentChoices() {
        val container = binding.accentOptionsContainer
        container.removeAllViews()
        val selectedId = stateStore.getAccentColorId()
        val density = resources.displayMetrics.density
        val heightPx = (60 * density).toInt()
        val horizPad = (20 * density).toInt()
        val endMargin = (12 * density).toInt()
        val strokeSelected = (3 * density).toInt()
        val strokeIdle = (1 * density).toInt()
        val radiusPx = 14f * density

        for (option in AccentPalette.options) {
            val isSelected = option.id == selectedId
            val chip = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(horizPad, 0, horizPad, 0)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    heightPx
                ).apply { marginEnd = endMargin }
                background = GradientDrawable().apply {
                    cornerRadius = radiusPx
                    setColor(if (isSelected) Color.parseColor("#1E232B") else Color.parseColor("#14171D"))
                    setStroke(
                        if (isSelected) strokeSelected else strokeIdle,
                        if (isSelected) option.colorInt else Color.parseColor("#2A323D")
                    )
                }
                isClickable = true
                isFocusable = true
                setOnClickListener {
                    stateStore.saveAccentColorId(option.id)
                    applySelectedAccent(option)
                    renderAccentChoices()
                    triggerServiceRescan()
                }
            }

            val dotSize = (22 * density).toInt()
            val dot = TextView(this).apply {
                layoutParams = LinearLayout.LayoutParams(dotSize, dotSize).apply {
                    marginEnd = (10 * density).toInt()
                }
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(option.colorInt)
                }
            }

            val label = TextView(this).apply {
                text = if (option.isDefault) "${option.label} (Default)" else option.label
                setTextColor(Color.parseColor("#F4F6F8"))
                textSize = 16f
            }

            chip.addView(dot)
            chip.addView(label)
            container.addView(chip)
        }
    }

    private fun applySelectedAccent(option: AccentOption) {
        binding.btnChooseFolder.backgroundTintList = ColorStateList.valueOf(option.colorInt)
        binding.btnChooseFolder.setTextColor(option.onAccentInt)
        binding.txtAccentStatus.text = if (option.isDefault) {
            "${option.label} (Default · ${option.colorHex})"
        } else {
            "${option.label} (${option.colorHex})"
        }
        binding.txtAccentStatus.setTextColor(option.colorInt)
    }

    private fun showFolderArtDialog() {
        repository.scan(stateStore.getRootTreeUri())
        val leafFolders = repository.getLeafFolders()
        if (leafFolders.isEmpty()) {
            Toast.makeText(this, "Select a music folder with audio tracks first.", Toast.LENGTH_SHORT).show()
            return
        }
        val names = leafFolders.map { it.path.ifBlank { it.name } }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("Choose Folder")
            .setItems(names) { _, which ->
                showCoverPresetDialog(leafFolders[which].path, leafFolders[which].name)
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun showCoverPresetDialog(folderPath: String, folderName: String) {
        val autoPreset = CoverArtPack.deterministicPresetFor(folderPath)
        val choices = mutableListOf(
            "Upload Custom Image…",
            "Use Automatic (${autoPreset.name})"
        )
        CoverArtPack.presets.forEach { preset ->
            choices.add(
                if (preset.id == autoPreset.id) "${preset.name} (Auto)" else preset.name
            )
        }
        AlertDialog.Builder(this)
            .setTitle("Cover art: $folderName")
            .setItems(choices.toTypedArray()) { _, idx ->
                when (idx) {
                    0 -> {
                        pendingCoverFolderPath = folderPath
                        pickCoverImageLauncher.launch(arrayOf("image/*"))
                    }
                    1 -> {
                        stateStore.saveFolderCoverOverride(folderPath, null)
                        triggerServiceRescan()
                        Toast.makeText(this, "Reset $folderName to automatic cover.", Toast.LENGTH_SHORT).show()
                    }
                    else -> {
                        val preset = CoverArtPack.presets[idx - 2]
                        stateStore.saveFolderCoverOverride(folderPath, "preset:${preset.id}")
                        triggerServiceRescan()
                        Toast.makeText(this, "Set $folderName cover to ${preset.name}.", Toast.LENGTH_SHORT).show()
                    }
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun formatMs(ms: Long): String {
        val totalSec = (ms / 1000L).coerceAtLeast(0L)
        val mins = totalSec / 60
        val secs = totalSec % 60
        return String.format("%d:%02d", mins, secs)
    }
}
