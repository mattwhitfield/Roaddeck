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
import com.roaddeck.aaos.data.PlaybackStateStore
import com.roaddeck.aaos.databinding.ActivityMainBinding
import com.roaddeck.aaos.service.RoadDeckLibraryService

@UnstableApi
class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var stateStore: PlaybackStateStore
    private var controllerFuture: ListenableFuture<MediaController>? = null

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
            triggerServiceRescan()
            Toast.makeText(this, "Music folder saved. Open Media to browse.", Toast.LENGTH_SHORT).show()
        }

    private val audioPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (granted) {
                triggerServiceRescan()
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        stateStore = PlaybackStateStore(this)

        binding.btnChooseFolder.setOnClickListener {
            openFolderLauncher.launch(null)
        }

        binding.btnRescan.setOnClickListener {
            triggerServiceRescan()
            Toast.makeText(this, "Rescanning internal storage folders…", Toast.LENGTH_SHORT).show()
        }

        binding.btnClearResume.setOnClickListener {
            stateStore.clearResumeState()
            updateUi()
            Toast.makeText(this, "Saved playback position cleared.", Toast.LENGTH_SHORT).show()
        }

        ensureAudioPermission()
        connectMediaController()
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

    private fun triggerServiceRescan() {
        val future = controllerFuture ?: return
        future.addListener({
            try {
                val controller = future.get()
                controller.sendCustomCommand(
                    SessionCommand(RoadDeckLibraryService.CMD_RESCAN_STORAGE, Bundle.EMPTY),
                    Bundle.EMPTY
                )
            } catch (_: Exception) {
                // Service will scan automatically when launched by AAOS Media Center
            }
        }, MoreExecutors.directExecutor())
    }

    private fun updateUi() {
        val savedUriStr = stateStore.getRootTreeUri()
        if (savedUriStr != null) {
            val doc = DocumentFile.fromTreeUri(this, Uri.parse(savedUriStr))
            val label = doc?.name ?: savedUriStr
            binding.txtFolderStatus.text = "Selected: $label"
        } else {
            binding.txtFolderStatus.text = getString(com.roaddeck.aaos.R.string.status_no_folder)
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

    private fun formatMs(ms: Long): String {
        val totalSec = (ms / 1000L).coerceAtLeast(0L)
        val mins = totalSec / 60
        val secs = totalSec % 60
        return String.format("%d:%02d", mins, secs)
    }
}
