import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Disc3, Folder, HardDrive, ListMusic } from 'lucide-react';
import {
  FolderNode,
  LibrarySource,
  NavTab,
  ThemePreference,
  ToastNotice,
  TrackItem,
} from './types/audio';
import { buildSampleLibrary } from './services/sampleLibrary';
import {
  scanDirectoryHandle,
  scanFileList,
  ScanProgress,
  supportsDirectoryPicker,
} from './services/localScanner';
import {
  loadDirectoryHandle,
  loadThemePreference,
  saveDirectoryHandle,
  saveThemePreference,
} from './services/storageDb';
import {
  applyAccentColor,
  loadAccentPreference,
  saveAccentPreference,
  AccentSelection,
} from './utils/accent';
import {
  FolderCoverOverride,
  getDeterministicCoverForFolder,
  loadFolderCoverOverrides,
  resolveOverrideUrl,
  saveFolderCoverOverrides,
} from './utils/coverArtPack';
import { useAudioEngine } from './hooks/useAudioEngine';
import { HeaderBar } from './components/HeaderBar';
import { NowPlayingView } from './components/NowPlayingView';
import { FolderBrowserView } from './components/FolderBrowserView';
import { QueueView } from './components/QueueView';
import { StorageView } from './components/StorageView';
import { MiniPlayerBar } from './components/MiniPlayerBar';
import { CoverArtPickerModal } from './components/CoverArtPickerModal';

export default function App() {
  const initialSample = useMemo(() => buildSampleLibrary(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const localObjectUrlsRef = useRef<string[]>([]);
  const toastCounterRef = useRef(0);

  const [activeTab, setActiveTab] = useState<NavTab>('now-playing');
  const [source, setSource] = useState<LibrarySource>('sample');
  const [rootFolderName, setRootFolderName] = useState(initialSample.rootFolderName);
  const [tracks, setTracks] = useState<TrackItem[]>(initialSample.tracks);
  const [folders, setFolders] = useState<Record<string, FolderNode>>(initialSample.folders);
  const [currentFolderPath, setCurrentFolderPath] = useState<string>('Music');

  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<ScanProgress | null>(null);
  const [savedDirHandle, setSavedDirHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [theme, setTheme] = useState<ThemePreference>(() => loadThemePreference());
  const [accent, setAccent] = useState<AccentSelection>(() => loadAccentPreference());
  const [folderCoverOverrides, setFolderCoverOverrides] = useState<
    Record<string, FolderCoverOverride>
  >(() => loadFolderCoverOverrides());
  const [coverPickerTarget, setCoverPickerTarget] = useState<{
    path: string;
    name: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const showToast = useCallback((message: string) => {
    toastCounterRef.current += 1;
    const id = toastCounterRef.current;
    setToast({ id, message });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 2800);
  }, []);

  // Apply cabin Night/Day/Auto theme on <html>
  useEffect(() => {
    const apply = () => {
      const root = document.documentElement;
      if (theme === 'night') {
        root.classList.add('dark');
      } else if (theme === 'day') {
        root.classList.remove('dark');
      } else {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.classList.toggle('dark', prefersDark);
      }
    };
    apply();
    saveThemePreference(theme);

    if (theme === 'auto') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => apply();
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [theme]);

  // Apply accent color tokens to root element and persist preference
  useEffect(() => {
    applyAccentColor(accent.hex);
    saveAccentPreference(accent);
  }, [accent]);

  // Check for previously stored FileSystemDirectoryHandle in IndexedDB
  useEffect(() => {
    loadDirectoryHandle().then((handle) => {
      if (handle) setSavedDirHandle(handle);
    });
  }, []);

  // Cleanup local object URLs on unmount
  useEffect(() => {
    return () => {
      for (const url of localObjectUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      localObjectUrlsRef.current = [];
    };
  }, []);

  const handleDurationResolved = useCallback((trackId: string, duration: number) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === trackId && t.duration === 0 ? { ...t, duration } : t))
    );
  }, []);

  // Persist folder cover art overrides
  useEffect(() => {
    saveFolderCoverOverrides(folderCoverOverrides);
  }, [folderCoverOverrides]);

  // Apply custom folder cover overrides and deterministic fallback art live
  const resolvedFolders = useMemo(() => {
    const out: Record<string, FolderNode> = {};
    for (const [key, node] of Object.entries(folders)) {
      if (node.subfolders.length > 0) {
        // Parent folders containing subfolders always display the folder-waveform icon
        out[key] = { ...node, coverUrl: undefined, cropCover: false };
      } else {
        const overrideUrl = resolveOverrideUrl(folderCoverOverrides[node.path]);
        if (overrideUrl) {
          out[key] = { ...node, coverUrl: overrideUrl, cropCover: false };
        } else if (!node.coverUrl) {
          out[key] = {
            ...node,
            coverUrl: getDeterministicCoverForFolder(node.path).url,
            cropCover: false,
          };
        } else {
          out[key] = node;
        }
      }
    }
    return out;
  }, [folders, folderCoverOverrides]);

  const resolvedTracks = useMemo(() => {
    return tracks.map((track) => {
      const override = folderCoverOverrides[track.folderPath];
      const overrideUrl = resolveOverrideUrl(override);
      if (overrideUrl) {
        return {
          ...track,
          artworkUrl: overrideUrl,
          cropArtwork: false,
          artworkSource: 'custom' as const,
        };
      }
      if (!track.artworkUrl) {
        const fallback = resolvedFolders[track.folderPath]?.coverUrl || getDeterministicCoverForFolder(track.folderPath).url;
        return {
          ...track,
          artworkUrl: fallback,
          cropArtwork: false,
          artworkSource: 'generated' as const,
        };
      }
      return track;
    });
  }, [tracks, folderCoverOverrides, resolvedFolders]);

  const handleSetFolderCover = useCallback(
    (folderPath: string, override: FolderCoverOverride | null) => {
      setFolderCoverOverrides((prev) => {
        const next = { ...prev };
        if (override) {
          next[folderPath] = override;
        } else {
          delete next[folderPath];
        }
        return next;
      });
      showToast(override ? 'Updated folder cover art' : 'Reset folder to automatic cover');
    },
    [showToast]
  );

  const engine = useAudioEngine({
    tracks: resolvedTracks,
    source,
    rootFolderName,
    onNotify: showToast,
    onDurationResolved: handleDurationResolved,
  });

  const revokeOldLocalUrls = () => {
    for (const url of localObjectUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    localObjectUrlsRef.current = [];
  };

  const applyScannedLibrary = useCallback(
    (
      result: {
        tracks: TrackItem[];
        folders: Record<string, FolderNode>;
        rootFolderName: string;
        createdObjectUrls: string[];
      },
      switchToFolders = true
    ) => {
      revokeOldLocalUrls();
      localObjectUrlsRef.current = result.createdObjectUrls;
      setTracks(result.tracks);
      setFolders(result.folders);
      setRootFolderName(result.rootFolderName);
      setSource('local');
      setCurrentFolderPath('');

      if (result.tracks.length === 0) {
        showToast('No supported audio files found in that folder');
        return;
      }

      const restored = engine.restoreSavedStateForLocal(result.tracks);
      if (restored) {
        showToast(`Loaded ${result.tracks.length} tracks and restored last position`);
        setActiveTab('now-playing');
      } else {
        showToast(`Loaded ${result.tracks.length} tracks from ${result.rootFolderName}`);
        if (switchToFolders) setActiveTab('folders');
      }
    },
    [engine, showToast]
  );

  const handleOpenLocalPicker = useCallback(async () => {
    if (supportsDirectoryPicker()) {
      try {
        // @ts-expect-error showDirectoryPicker is available on Chromium / AAOS WebView
        const dirHandle: FileSystemDirectoryHandle = await window.showDirectoryPicker({
          mode: 'read',
        });
        setIsScanning(true);
        setScanProgress({ scanned: 0, total: 1, currentFile: dirHandle.name });
        const result = await scanDirectoryHandle(dirHandle, setScanProgress);
        await saveDirectoryHandle(dirHandle);
        setSavedDirHandle(dirHandle);
        applyScannedLibrary(result);
      } catch (err) {
        if ((err as DOMException)?.name !== 'AbortError') {
          fileInputRef.current?.click();
        }
      } finally {
        setIsScanning(false);
        setScanProgress(null);
      }
    } else {
      fileInputRef.current?.click();
    }
  }, [applyScannedLibrary]);

  const handleReconnectSavedHandle = useCallback(async () => {
    if (!savedDirHandle) return;
    try {
      // @ts-expect-error requestPermission is supported on Chromium FileSystemDirectoryHandle
      const perm = await savedDirHandle.requestPermission({ mode: 'read' });
      if (perm !== 'granted') {
        showToast('Folder access permission was declined');
        return;
      }
      setIsScanning(true);
      setScanProgress({ scanned: 0, total: 1, currentFile: savedDirHandle.name });
      const result = await scanDirectoryHandle(savedDirHandle, setScanProgress);
      applyScannedLibrary(result, false);
    } catch {
      showToast('Could not reopen saved folder — select it again');
      handleOpenLocalPicker();
    } finally {
      setIsScanning(false);
      setScanProgress(null);
    }
  }, [savedDirHandle, applyScannedLibrary, showToast, handleOpenLocalPicker]);

  const handleFallbackFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;
      setIsScanning(true);
      setScanProgress({ scanned: 0, total: files.length, currentFile: files[0].name });
      try {
        const result = await scanFileList(files, setScanProgress);
        applyScannedLibrary(result);
      } finally {
        setIsScanning(false);
        setScanProgress(null);
        e.target.value = '';
      }
    },
    [applyScannedLibrary]
  );

  const handleUseSampleLibrary = useCallback(() => {
    revokeOldLocalUrls();
    const sample = buildSampleLibrary();
    setTracks(sample.tracks);
    setFolders(sample.folders);
    setRootFolderName(sample.rootFolderName);
    setSource('sample');
    setCurrentFolderPath('Music');
    const defaultIds = sample.tracks
      .filter((t) => t.folderPath === 'Music/Night Highway')
      .map((t) => t.id);
    engine.setQueueIds(defaultIds);
    engine.setQueueIndex(0);
    showToast('Switched to sample internal storage');
  }, [engine, showToast]);

  const folderCount = useMemo(
    () => Math.max(0, Object.keys(folders).length - 1),
    [folders]
  );

  const artworkTrackCount = useMemo(
    () => tracks.filter((t) => Boolean(t.artworkUrl)).length,
    [tracks]
  );

  return (
    <div className="h-screen w-full overflow-hidden flex flex-col bg-[#F3F4F6] dark:bg-[#0B0D10] text-[#11151B] dark:text-[#F4F6F8]">
      {/* Hidden webkitdirectory input fallback for non-FileSystem-Access browsers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        webkitdirectory=""
        onChange={handleFallbackFileChange}
        className="hidden"
        aria-hidden="true"
      />

      <HeaderBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenFolder={handleOpenLocalPicker}
        queueCount={engine.queueTracks.length}
        isScanning={isScanning}
      />

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 overflow-hidden relative">
        {activeTab === 'now-playing' && (
          <NowPlayingView
            currentTrack={engine.currentTrack}
            queueTracks={engine.queueTracks}
            queueIndex={engine.queueIndex}
            isPlaying={engine.isPlaying}
            currentTime={engine.currentTime}
            duration={engine.duration}
            volume={engine.volume}
            muted={engine.muted}
            shuffle={engine.shuffle}
            repeat={engine.repeat}
            resumePrompt={engine.resumePrompt}
            onTogglePlay={engine.togglePlay}
            onPrev={engine.prevTrack}
            onNext={() => engine.nextTrack(false)}
            onSeek={engine.seekTo}
            onSkipBy={engine.skipBy}
            onVolumeChange={engine.setVolume}
            onToggleMute={engine.toggleMute}
            onToggleShuffle={engine.toggleShuffle}
            onCycleRepeat={engine.cycleRepeat}
            onJumpToIndex={engine.jumpToQueueIndex}
            onOpenFolder={(folderPath) => {
              setCurrentFolderPath(folderPath);
              setActiveTab('folders');
            }}
            onOpenQueueTab={() => setActiveTab('queue')}
            onOpenFoldersTab={() => setActiveTab('folders')}
            onDismissResume={engine.dismissResumePrompt}
          />
        )}

        {activeTab === 'folders' && (
          <FolderBrowserView
            folders={resolvedFolders}
            tracks={resolvedTracks}
            currentFolderPath={currentFolderPath}
            currentTrackId={engine.currentTrack?.id || null}
            isPlaying={engine.isPlaying}
            rootFolderName={rootFolderName}
            onNavigateFolder={setCurrentFolderPath}
            onPlayFolder={(folderTracks, label, startIndex) => {
              engine.playFolder(folderTracks, label, startIndex);
            }}
            onEnqueueTracks={engine.enqueueTracks}
            onPlayNext={engine.playNextInQueue}
            onOpenLocalPicker={handleOpenLocalPicker}
            onChangeFolderArt={(path, name) => setCoverPickerTarget({ path, name })}
          />
        )}

        {activeTab === 'queue' && (
          <QueueView
            queueTracks={engine.queueTracks}
            queueIndex={engine.queueIndex}
            currentTime={engine.currentTime}
            duration={engine.duration}
            isPlaying={engine.isPlaying}
            onJumpToIndex={engine.jumpToQueueIndex}
            onRemoveIndex={engine.removeQueueIndex}
            onMoveItem={engine.moveQueueItem}
            onShuffleUpcoming={engine.shuffleUpcoming}
            onClearUpcoming={engine.clearUpcoming}
            onOpenFolders={() => setActiveTab('folders')}
            onOpenNowPlaying={() => setActiveTab('now-playing')}
          />
        )}

        {activeTab === 'storage' && (
          <StorageView
            source={source}
            rootFolderName={rootFolderName}
            trackCount={tracks.length}
            folderCount={folderCount}
            artworkTrackCount={artworkTrackCount}
            hasSavedDirHandle={Boolean(savedDirHandle)}
            savedDirHandleName={savedDirHandle?.name || null}
            lastSavedSnapshot={engine.lastSavedSnapshot}
            isScanning={isScanning}
            scanProgress={scanProgress}
            theme={theme}
            accent={accent}
            onOpenLocalPicker={handleOpenLocalPicker}
            onReconnectSavedHandle={handleReconnectSavedHandle}
            onUseSampleLibrary={handleUseSampleLibrary}
            onPauseAndSave={engine.pauseAndSave}
            onResumePlayback={() => {
              setActiveTab('now-playing');
              if (!engine.isPlaying) engine.togglePlay();
            }}
            onClearSavedResume={engine.clearSavedResume}
            onThemeChange={setTheme}
            onAccentChange={setAccent}
          />
        )}

        {/* Transient feedback toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-24 z-50 px-5 py-3 rounded-xl bg-[#181C23] dark:bg-[#232933] text-[#F4F6F8] text-sm font-medium shadow-xl border border-white/10 whitespace-nowrap"
          >
            {toast.message}
          </div>
        )}
      </main>

      {/* Persistent compact mini-player bar on browsing tabs */}
      {activeTab !== 'now-playing' && engine.currentTrack && (
        <MiniPlayerBar
          track={engine.currentTrack}
          isPlaying={engine.isPlaying}
          currentTime={engine.currentTime}
          duration={engine.duration}
          onTogglePlay={engine.togglePlay}
          onPrev={engine.prevTrack}
          onNext={() => engine.nextTrack(false)}
          onSeek={engine.seekTo}
          onOpenNowPlaying={() => setActiveTab('now-playing')}
        />
      )}

      {/* Mobile bottom tab navigation (hidden on md+ head units) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden shrink-0 grid grid-cols-4 h-16 border-t border-black/10 dark:border-white/10 bg-white dark:bg-[#0E1116]"
      >
        {(
          [
            { id: 'now-playing', label: 'Playing', icon: Disc3 },
            { id: 'folders', label: 'Folders', icon: Folder },
            { id: 'queue', label: 'Queue', icon: ListMusic },
            { id: 'storage', label: 'Storage', icon: HardDrive },
          ] as { id: NavTab; label: string; icon: typeof Disc3 }[]
        ).map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                isActive
                  ? 'text-[var(--rd-accent-ink-light)] dark:text-[var(--rd-accent-ink-dark)]'
                  : 'text-[#5C6673] dark:text-[#8E98A6]'
              }`}
            >
              <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} />
              <span className="text-[10px] font-semibold tracking-tight">{label}</span>
            </button>
          );
        })}
      </nav>
      {coverPickerTarget && (
        <CoverArtPickerModal
          folderPath={coverPickerTarget.path}
          folderName={coverPickerTarget.name}
          currentOverride={folderCoverOverrides[coverPickerTarget.path]}
          onSelect={(override) => handleSetFolderCover(coverPickerTarget.path, override)}
          onClose={() => setCoverPickerTarget(null)}
        />
      )}
    </div>
  );
}
