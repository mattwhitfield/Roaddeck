import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LibrarySource,
  RepeatMode,
  SavedPlaybackState,
  TrackItem,
} from '../types/audio';
import { getSampleAudioUrl } from '../services/sampleLibrary';
import {
  clearPlaybackState,
  loadPlaybackState,
  savePlaybackState,
} from '../services/storageDb';

interface UseAudioEngineOptions {
  tracks: TrackItem[];
  source: LibrarySource;
  rootFolderName: string;
  onNotify: (msg: string) => void;
  onDurationResolved?: (trackId: string, duration: number) => void;
}

export function useAudioEngine({
  tracks,
  source,
  rootFolderName,
  onNotify,
  onDurationResolved,
}: UseAudioEngineOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const localBlobUrlRef = useRef<string | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const autoPlayAfterLoadRef = useRef(false);
  const lastSavedTickRef = useRef(0);

  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [resumePrompt, setResumePrompt] = useState<SavedPlaybackState | null>(null);
  const [lastSavedSnapshot, setLastSavedSnapshot] = useState<SavedPlaybackState | null>(() =>
    loadPlaybackState()
  );
  const [hasInitializedSample, setHasInitializedSample] = useState(false);

  const trackMap = useMemo(() => {
    const map = new Map<string, TrackItem>();
    for (const t of tracks) map.set(t.id, t);
    return map;
  }, [tracks]);

  const currentTrack = useMemo(() => {
    if (queueIndex < 0 || queueIndex >= queueIds.length) return null;
    return trackMap.get(queueIds[queueIndex]) || null;
  }, [queueIds, queueIndex, trackMap]);

  const queueTracks = useMemo(
    () => queueIds.map((id) => trackMap.get(id)).filter((t): t is TrackItem => Boolean(t)),
    [queueIds, trackMap]
  );

  // Persist current playback snapshot immediately
  const persistNow = useCallback(
    (overrideTime?: number, overrideQueueIds?: string[], overrideIndex?: number) => {
      const qIds = overrideQueueIds ?? queueIds;
      const qIdx = overrideIndex ?? queueIndex;
      const activeId = qIdx >= 0 && qIdx < qIds.length ? qIds[qIdx] : null;
      const activeTrack = activeId ? trackMap.get(activeId) : null;
      if (!activeTrack) return;

      const t = overrideTime ?? audioRef.current?.currentTime ?? currentTime;
      const d =
        audioRef.current && Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0
          ? audioRef.current.duration
          : duration || activeTrack.duration;

      const snapshot: SavedPlaybackState = {
        version: 1,
        source,
        currentTrackId: activeTrack.id,
        currentTrackPath: activeTrack.path,
        currentTrackTitle: activeTrack.title,
        currentTrackArtist: activeTrack.artist,
        currentTrackAlbum: activeTrack.album,
        currentFolderPath: activeTrack.folderPath,
        currentArtworkUrl: activeTrack.source === 'sample' ? activeTrack.artworkUrl || null : null,
        currentTime: Number.isFinite(t) ? t : 0,
        duration: Number.isFinite(d) ? d : 0,
        queueIds: qIds,
        queuePaths: qIds.map((id) => trackMap.get(id)?.path || id),
        queueIndex: qIdx,
        shuffle,
        repeat,
        volume,
        muted,
        resumeAutoHint: true,
        savedAt: Date.now(),
        rootFolderName,
      };

      savePlaybackState(snapshot);
      setLastSavedSnapshot(snapshot);
    },
    [
      queueIds,
      queueIndex,
      trackMap,
      currentTime,
      duration,
      source,
      shuffle,
      repeat,
      volume,
      muted,
      rootFolderName,
    ]
  );

  // Keep latest persist function available to window lifecycle listeners
  const persistNowRef = useRef(persistNow);
  persistNowRef.current = persistNow;

  // Create singleton HTMLAudioElement
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = volume;
    audio.muted = muted;
    audioRef.current = audio;

    const handleLoadedMetadata = () => {
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      setDuration(dur);
      if (pendingSeekRef.current != null && dur > 0) {
        const clamped = Math.max(0, Math.min(dur - 0.5, pendingSeekRef.current));
        audio.currentTime = clamped;
        setCurrentTime(clamped);
        pendingSeekRef.current = null;
      }
      if (autoPlayAfterLoadRef.current) {
        autoPlayAfterLoadRef.current = false;
        audio.play().catch(() => {
          setIsPlaying(false);
        });
      }
    };

    const handleTimeUpdate = () => {
      const t = audio.currentTime;
      setCurrentTime(t);
      const now = Date.now();
      if (now - lastSavedTickRef.current >= 1200) {
        lastSavedTickRef.current = now;
        persistNowRef.current(t);
      }
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => {
      setIsPlaying(false);
      persistNowRef.current(audio.currentTime);
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);

    const handleBeforeUnload = () => persistNowRef.current();
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        persistNowRef.current();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      persistNowRef.current();
      audio.pause();
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (localBlobUrlRef.current) {
        URL.revokeObjectURL(localBlobUrlRef.current);
        localBlobUrlRef.current = null;
      }
    };
  }, []);

  // Load audio source whenever active track changes
  const activeTrackId = currentTrack?.id || null;
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    if (localBlobUrlRef.current) {
      URL.revokeObjectURL(localBlobUrlRef.current);
      localBlobUrlRef.current = null;
    }

    let nextSrc = '';
    if (currentTrack.source === 'sample' && currentTrack.synth) {
      nextSrc = getSampleAudioUrl(currentTrack.id, currentTrack.synth);
    } else if (currentTrack.file) {
      nextSrc = URL.createObjectURL(currentTrack.file);
      localBlobUrlRef.current = nextSrc;
    }

    if (!nextSrc) return;

    setDuration(currentTrack.duration || 0);
    audio.src = nextSrc;
    audio.load();
  }, [activeTrackId]);

  // Report resolved duration back to library state
  useEffect(() => {
    if (currentTrack && duration > 0 && currentTrack.duration === 0 && onDurationResolved) {
      onDurationResolved(currentTrack.id, duration);
    }
  }, [currentTrack, duration, onDurationResolved]);

  // Sync volume & mute
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
    }
  }, [volume, muted]);

  // Initialize from saved playback state on first load for sample library
  useEffect(() => {
    if (hasInitializedSample || tracks.length === 0 || source !== 'sample') return;
    setHasInitializedSample(true);

    const saved = loadPlaybackState();
    if (saved) {
      setVolumeState(typeof saved.volume === 'number' ? saved.volume : 0.85);
      setMuted(Boolean(saved.muted));
      setShuffle(Boolean(saved.shuffle));
      setRepeat(saved.repeat === 'all' || saved.repeat === 'one' ? saved.repeat : 'off');
    }

    if (saved && saved.source === 'sample' && saved.queueIds.length > 0) {
      const validIds = saved.queueIds.filter((id) => trackMap.has(id));
      if (validIds.length > 0) {
        const idx =
          saved.currentTrackId && validIds.includes(saved.currentTrackId)
            ? validIds.indexOf(saved.currentTrackId)
            : Math.min(Math.max(0, saved.queueIndex), validIds.length - 1);
        setQueueIds(validIds);
        setQueueIndex(idx);
        const startPos = Math.max(0, saved.currentTime || 0);
        pendingSeekRef.current = startPos;
        setCurrentTime(startPos);
        if (startPos > 2) {
          setResumePrompt(saved);
        }
        return;
      }
    }

    // Default first-ever queue: Night Highway folder
    const defaultQueue = tracks
      .filter((t) => t.folderPath === 'Music/Night Highway')
      .map((t) => t.id);
    if (defaultQueue.length > 0) {
      setQueueIds(defaultQueue);
      setQueueIndex(0);
    } else {
      setQueueIds(tracks.map((t) => t.id));
      setQueueIndex(0);
    }
  }, [tracks, source, hasInitializedSample, trackMap]);

  const restoreSavedStateForLocal = useCallback(
    (localTracks: TrackItem[]) => {
      const saved = loadPlaybackState();
      if (!saved || saved.source !== 'local') {
        if (localTracks.length > 0) {
          setQueueIds(localTracks.map((t) => t.id));
          setQueueIndex(0);
          setCurrentTime(0);
        }
        return false;
      }

      const byPath = new Map(localTracks.map((t) => [t.path, t.id]));
      const restoredQueue = saved.queuePaths
        .map((p) => byPath.get(p))
        .filter((id): id is string => Boolean(id));

      if (restoredQueue.length === 0 && localTracks.length > 0) {
        setQueueIds(localTracks.map((t) => t.id));
        setQueueIndex(0);
        return false;
      }

      const targetId = saved.currentTrackPath ? byPath.get(saved.currentTrackPath) : undefined;
      const idx = targetId ? restoredQueue.indexOf(targetId) : Math.max(0, saved.queueIndex);
      const safeIdx = Math.min(Math.max(0, idx), restoredQueue.length - 1);

      setQueueIds(restoredQueue);
      setQueueIndex(safeIdx);
      setShuffle(Boolean(saved.shuffle));
      setRepeat(saved.repeat === 'all' || saved.repeat === 'one' ? saved.repeat : 'off');
      const startPos = Math.max(0, saved.currentTime || 0);
      pendingSeekRef.current = startPos;
      setCurrentTime(startPos);
      if (startPos > 1) {
        setResumePrompt(saved);
      }
      return true;
    },
    []
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    setResumePrompt(null);
    if (audio.paused) {
      audio.play().catch(() => {
        onNotify('Tap Play again to start audio output');
      });
    } else {
      audio.pause();
    }
  }, [currentTrack, onNotify]);

  const seekTo = useCallback(
    (timeSec: number) => {
      const audio = audioRef.current;
      const maxDur = duration || currentTrack?.duration || 0;
      const clamped = Math.max(0, maxDur > 0 ? Math.min(maxDur, timeSec) : timeSec);
      setCurrentTime(clamped);
      if (audio && audio.readyState >= 1) {
        audio.currentTime = clamped;
      } else {
        pendingSeekRef.current = clamped;
      }
      persistNow(clamped);
    },
    [duration, currentTrack, persistNow]
  );

  const skipBy = useCallback(
    (deltaSec: number) => {
      seekTo((audioRef.current?.currentTime ?? currentTime) + deltaSec);
    },
    [seekTo, currentTime]
  );

  const nextTrack = useCallback(
    (fromEnded = false) => {
      if (queueIds.length === 0) return;

      if (fromEnded && repeat === 'one') {
        seekTo(0);
        audioRef.current?.play().catch(() => {});
        return;
      }

      let nextIdx = queueIndex + 1;
      if (shuffle && queueIds.length > 1) {
        let candidate = queueIndex;
        let guard = 0;
        while (candidate === queueIndex && guard < 10) {
          candidate = Math.floor(Math.random() * queueIds.length);
          guard++;
        }
        nextIdx = candidate;
      } else if (nextIdx >= queueIds.length) {
        if (repeat === 'all' || !fromEnded) {
          nextIdx = 0;
        } else {
          setIsPlaying(false);
          seekTo(0);
          return;
        }
      }

      setResumePrompt(null);
      pendingSeekRef.current = 0;
      autoPlayAfterLoadRef.current = true;
      setQueueIndex(nextIdx);
      setCurrentTime(0);
      persistNow(0, queueIds, nextIdx);
    },
    [queueIds, queueIndex, repeat, shuffle, seekTo, persistNow]
  );

  const prevTrack = useCallback(() => {
    if (queueIds.length === 0) return;
    if ((audioRef.current?.currentTime ?? currentTime) > 4) {
      seekTo(0);
      return;
    }
    const prevIdx = queueIndex <= 0 ? queueIds.length - 1 : queueIndex - 1;
    setResumePrompt(null);
    pendingSeekRef.current = 0;
    autoPlayAfterLoadRef.current = true;
    setQueueIndex(prevIdx);
    setCurrentTime(0);
    persistNow(0, queueIds, prevIdx);
  }, [queueIds, queueIndex, currentTime, seekTo, persistNow]);

  // Attach ended handler with latest nextTrack
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onEnded = () => nextTrack(true);
    audio.addEventListener('ended', onEnded);
    return () => audio.removeEventListener('ended', onEnded);
  }, [nextTrack]);

  // Hardware steering-wheel & AAOS Media Session API integration
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        artwork: currentTrack.artworkUrl
          ? [{ src: currentTrack.artworkUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
      navigator.mediaSession.setActionHandler('play', () => togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack(false));
      navigator.mediaSession.setActionHandler('seekbackward', () => skipBy(-15));
      navigator.mediaSession.setActionHandler('seekforward', () => skipBy(30));
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') seekTo(details.seekTime);
      });
    } catch {
      // Ignore unsupported MediaSession actions
    }
  }, [currentTrack, togglePlay, prevTrack, nextTrack, skipBy, seekTo]);

  const playFolder = useCallback(
    (folderTracks: TrackItem[], folderLabel: string, startIndex = 0) => {
      if (folderTracks.length === 0) return;
      const ids = folderTracks.map((t) => t.id);
      const safeStart = Math.max(0, Math.min(ids.length - 1, startIndex));
      setResumePrompt(null);
      pendingSeekRef.current = 0;
      autoPlayAfterLoadRef.current = true;
      setQueueIds(ids);
      setQueueIndex(safeStart);
      setCurrentTime(0);
      persistNow(0, ids, safeStart);
      onNotify(`Playing ${folderLabel}`);
    },
    [persistNow, onNotify]
  );

  const enqueueTracks = useCallback(
    (items: TrackItem[], label?: string) => {
      if (items.length === 0) return;
      const newIds = items.map((t) => t.id);
      if (queueIds.length === 0) {
        setQueueIds(newIds);
        setQueueIndex(0);
        pendingSeekRef.current = 0;
        autoPlayAfterLoadRef.current = true;
        persistNow(0, newIds, 0);
      } else {
        const merged = [...queueIds, ...newIds];
        setQueueIds(merged);
        persistNow(undefined, merged, queueIndex);
      }
      onNotify(
        label
          ? `Added ${label} (${items.length}) to queue`
          : items.length === 1
          ? `Queued "${items[0].title}"`
          : `Added ${items.length} tracks to queue`
      );
    },
    [queueIds, queueIndex, persistNow, onNotify]
  );

  const playNextInQueue = useCallback(
    (track: TrackItem) => {
      if (queueIds.length === 0 || queueIndex < 0) {
        setQueueIds([track.id]);
        setQueueIndex(0);
        pendingSeekRef.current = 0;
        autoPlayAfterLoadRef.current = true;
        persistNow(0, [track.id], 0);
      } else {
        const nextList = [...queueIds];
        nextList.splice(queueIndex + 1, 0, track.id);
        setQueueIds(nextList);
        persistNow(undefined, nextList, queueIndex);
      }
      onNotify(`"${track.title}" will play next`);
    },
    [queueIds, queueIndex, persistNow, onNotify]
  );

  const jumpToQueueIndex = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= queueIds.length) return;
      setResumePrompt(null);
      pendingSeekRef.current = 0;
      autoPlayAfterLoadRef.current = true;
      setQueueIndex(idx);
      setCurrentTime(0);
      persistNow(0, queueIds, idx);
    },
    [queueIds, persistNow]
  );

  const removeQueueIndex = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= queueIds.length) return;
      const updated = queueIds.filter((_, i) => i !== idx);
      let nextIdx = queueIndex;
      if (updated.length === 0) {
        nextIdx = -1;
        audioRef.current?.pause();
        setIsPlaying(false);
        setCurrentTime(0);
      } else if (idx < queueIndex) {
        nextIdx = queueIndex - 1;
      } else if (idx === queueIndex) {
        nextIdx = Math.min(idx, updated.length - 1);
        pendingSeekRef.current = 0;
        setCurrentTime(0);
      }
      setQueueIds(updated);
      setQueueIndex(nextIdx);
      persistNow(undefined, updated, nextIdx);
    },
    [queueIds, queueIndex, persistNow]
  );

  const moveQueueItem = useCallback(
    (fromIdx: number, toIdx: number) => {
      if (
        fromIdx === toIdx ||
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= queueIds.length ||
        toIdx >= queueIds.length
      ) {
        return;
      }
      const next = [...queueIds];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);

      let nextCurrent = queueIndex;
      if (queueIndex === fromIdx) {
        nextCurrent = toIdx;
      } else if (fromIdx < queueIndex && toIdx >= queueIndex) {
        nextCurrent = queueIndex - 1;
      } else if (fromIdx > queueIndex && toIdx <= queueIndex) {
        nextCurrent = queueIndex + 1;
      }

      setQueueIds(next);
      setQueueIndex(nextCurrent);
      persistNow(undefined, next, nextCurrent);
    },
    [queueIds, queueIndex, persistNow]
  );

  const shuffleUpcoming = useCallback(() => {
    if (queueIds.length <= queueIndex + 2) return;
    const head = queueIds.slice(0, queueIndex + 1);
    const tail = queueIds.slice(queueIndex + 1);
    for (let i = tail.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [tail[i], tail[j]] = [tail[j], tail[i]];
    }
    const merged = [...head, ...tail];
    setQueueIds(merged);
    persistNow(undefined, merged, queueIndex);
    onNotify('Shuffled upcoming queue');
  }, [queueIds, queueIndex, persistNow, onNotify]);

  const clearUpcoming = useCallback(() => {
    if (queueIndex < 0) return;
    const remaining = queueIds.slice(0, queueIndex + 1);
    setQueueIds(remaining);
    persistNow(undefined, remaining, queueIndex);
    onNotify('Cleared upcoming tracks');
  }, [queueIds, queueIndex, persistNow, onNotify]);

  const setVolume = useCallback(
    (v: number) => {
      const clamped = Math.max(0, Math.min(1, v));
      setVolumeState(clamped);
      if (clamped > 0 && muted) setMuted(false);
    },
    [muted]
  );

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((s) => {
      const next = !s;
      onNotify(next ? 'Shuffle on' : 'Shuffle off');
      return next;
    });
  }, [onNotify]);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => {
      const next: RepeatMode = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
      onNotify(next === 'off' ? 'Repeat off' : next === 'all' ? 'Repeat queue' : 'Repeat track');
      return next;
    });
  }, [onNotify]);

  const dismissResumePrompt = useCallback(() => setResumePrompt(null), []);

  const clearSavedResume = useCallback(() => {
    clearPlaybackState();
    setLastSavedSnapshot(null);
    setResumePrompt(null);
    onNotify('Cleared saved playback position');
  }, [onNotify]);

  const pauseAndSave = useCallback(() => {
    audioRef.current?.pause();
    persistNow(audioRef.current?.currentTime ?? currentTime);
    onNotify('Playback paused and position saved');
  }, [persistNow, currentTime, onNotify]);

  return {
    queueIds,
    queueTracks,
    queueIndex,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    resumePrompt,
    lastSavedSnapshot,
    togglePlay,
    seekTo,
    skipBy,
    nextTrack,
    prevTrack,
    playFolder,
    enqueueTracks,
    playNextInQueue,
    jumpToQueueIndex,
    removeQueueIndex,
    moveQueueItem,
    shuffleUpcoming,
    clearUpcoming,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    dismissResumePrompt,
    clearSavedResume,
    pauseAndSave,
    restoreSavedStateForLocal,
    persistNow,
    setQueueIds,
    setQueueIndex,
  };
}
