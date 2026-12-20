import {
  Folder,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RepeatMode, SavedPlaybackState, TrackItem } from '../types/audio';
import { formatTime } from '../utils/format';
import { AlbumArtwork } from './AlbumArtwork';

interface NowPlayingViewProps {
  currentTrack: TrackItem | null;
  queueTracks: TrackItem[];
  queueIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  resumePrompt: SavedPlaybackState | null;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (timeSec: number) => void;
  onSkipBy: (deltaSec: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onJumpToIndex: (idx: number) => void;
  onOpenFolder: (folderPath: string) => void;
  onOpenQueueTab: () => void;
  onOpenFoldersTab: () => void;
  onDismissResume: () => void;
}

export function NowPlayingView({
  currentTrack,
  queueTracks,
  queueIndex,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  shuffle,
  repeat,
  resumePrompt,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onSkipBy,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onJumpToIndex,
  onOpenFolder,
  onOpenQueueTab,
  onOpenFoldersTab,
  onDismissResume,
}: NowPlayingViewProps) {
  if (!currentTrack) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center">
        <div className="w-20 h-20 rounded-2xl bg-black/5 dark:bg-white/6 flex items-center justify-center text-[#74808E] mb-6">
          <ListMusic size={34} strokeWidth={1.6} />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#11151B] dark:text-[#F4F6F8] mb-2">
          Nothing in the play queue
        </h1>
        <p className="text-base text-[#5C6673] dark:text-[#96A0AC] max-w-md mb-8">
          Browse a folder from internal storage and start playing or add tracks to your queue.
        </p>
        <button
          type="button"
          onClick={onOpenFoldersTab}
          className="min-h-[52px] px-7 rounded-xl bg-[var(--rd-accent)] hover:bg-[var(--rd-accent-hover)] text-[var(--rd-accent-text)] font-semibold text-base cursor-pointer transition-colors"
        >
          Browse Folders
        </button>
      </div>
    );
  }

  const safeDur = Math.max(duration || currentTrack.duration || 0, 1);
  const clampedTime = Math.min(currentTime, safeDur);
  const remaining = Math.max(0, safeDur - clampedTime);
  const progressPct = Math.max(0, Math.min(100, (clampedTime / safeDur) * 100));
  const volumePct = muted ? 0 : Math.round(volume * 100);

  const upcomingTracks = queueTracks
    .map((t, idx) => ({ track: t, index: idx }))
    .filter((entry) => entry.index > queueIndex)
    .slice(0, 4);

  const ambientHex = currentTrack.accentColor || 'var(--rd-accent)';

  return (
    <div className="relative h-full overflow-y-auto cockpit-scroll">
      {/* Subtle ambient color glow behind active artwork */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-16 h-[520px] opacity-[0.16] dark:opacity-[0.22] blur-3xl transition-colors duration-700"
        style={{
          background: `radial-gradient(circle at 26% 36%, ${ambientHex} 0%, transparent 58%)`,
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 lg:py-10 min-h-full flex flex-col justify-center">
        {/* Optional subtle resume banner when returning to the car */}
        {resumePrompt && !isPlaying && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 rounded-2xl bg-[#11151B]/5 dark:bg-white/[0.06] border border-black/8 dark:border-white/10">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#11151B] dark:text-[#F4F6F8]">
                Saved position ready to resume at{' '}
                <span className="font-mono tabular-nums text-[var(--rd-accent-ink-light)] dark:text-[var(--rd-accent-ink-dark)]">
                  {formatTime(resumePrompt.currentTime)}
                </span>
              </div>
              <div className="text-xs text-[#5C6673] dark:text-[#96A0AC] truncate">
                {resumePrompt.currentTrackTitle || currentTrack.title}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {resumePrompt.currentFolderPath || 'Root folder'}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onDismissResume}
                className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-[#5C6673] dark:text-[#A3AEB9] hover:bg-black/6 dark:hover:bg-white/8 cursor-pointer transition-colors"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                className="min-h-[44px] px-5 rounded-xl bg-[var(--rd-accent)] hover:bg-[var(--rd-accent-hover)] text-[var(--rd-accent-text)] text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Play size={16} fill="currentColor" />
                Resume Playback
              </button>
            </div>
          </div>
        )}

        {/* Two-column AAOS cockpit layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left: Hero Album Art */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-start">
            <div className="w-full max-w-[340px] sm:max-w-[390px] lg:max-w-none aspect-square">
              <AlbumArtwork
                src={currentTrack.artworkUrl}
                alt={`${currentTrack.album} album art`}
                cropFrame={currentTrack.cropArtwork}
                iconSize={64}
                className="w-full h-full rounded-2xl shadow-2xl shadow-black/25 dark:shadow-black/60 border border-black/8 dark:border-white/10"
              />
            </div>

            {/* Quiet folder shortcut under album cover */}
            <button
              type="button"
              onClick={() => onOpenFolder(currentTrack.folderPath)}
              className="mt-4 min-h-[44px] px-2 -ml-2 inline-flex items-center gap-2 text-sm text-[#5C6673] dark:text-[#96A0AC] hover:text-[#11151B] dark:hover:text-[#F4F6F8] cursor-pointer transition-colors max-w-full"
            >
              <Folder size={16} className="shrink-0" />
              <span className="truncate">
                {currentTrack.folderPath || 'Internal Storage'}
              </span>
            </button>
          </div>

          {/* Right: Track Info, Large Touch Transport, Scrubber & Up Next */}
          <div className="lg:col-span-7 flex flex-col">
            {/* Title & unboxed metadata */}
            <div className="mb-7">
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.12] text-[#11151B] dark:text-[#F4F6F8] [text-wrap:balance]">
                {currentTrack.title}
              </h1>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-base sm:text-lg text-[#4B5563] dark:text-[#A8B2BE]">
                <span className="font-medium text-[#1F2730] dark:text-[#E6EBF0]">
                  {currentTrack.artist}
                </span>
                <span aria-hidden="true" className="opacity-45">·</span>
                <span>{currentTrack.album}</span>
                {currentTrack.year && (
                  <>
                    <span aria-hidden="true" className="opacity-45">·</span>
                    <span className="font-mono text-sm tabular-nums">{currentTrack.year}</span>
                  </>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-xs sm:text-sm text-[#6B7583] dark:text-[#7E8997]">
                <span className="font-mono">{currentTrack.format}</span>
                {currentTrack.artworkSource && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {currentTrack.artworkSource === 'embedded'
                        ? 'Embedded art'
                        : currentTrack.artworkSource === 'custom'
                        ? 'Custom folder art'
                        : currentTrack.artworkSource === 'generated'
                        ? 'Assigned cover art'
                        : 'Folder cover art'}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Track {queueIndex + 1} of {queueTracks.length}
                </span>
              </div>
            </div>

            {/* Scrubbing Timeline */}
            <div className="mb-7">
              <div className="py-2">
                <input
                  type="range"
                  min={0}
                  max={safeDur}
                  step={0.5}
                  value={clampedTime}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  aria-label="Track playback position"
                  className="aaos-slider w-full"
                  style={{
                    background: `linear-gradient(to right, var(--rd-accent) ${progressPct}%, rgba(128,136,148,0.28) ${progressPct}%)`,
                    height: '8px',
                    borderRadius: '9999px',
                  }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-xs sm:text-sm font-mono tabular-nums text-[#5C6673] dark:text-[#96A0AC]">
                <span>{formatTime(clampedTime)}</span>
                <span>-{formatTime(remaining)}</span>
              </div>
            </div>

            {/* Primary AAOS Touch Transport Controls */}
            <div className="flex items-center justify-between gap-2 sm:gap-4 mb-7">
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-label="Toggle shuffle"
                aria-pressed={shuffle}
                className={`min-w-[48px] min-h-[48px] rounded-xl flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rd-accent)] ${
                  shuffle
                    ? 'text-[var(--rd-accent-ink-light)] dark:text-[var(--rd-accent-ink-dark)] bg-[var(--rd-accent-soft)]'
                    : 'text-[#5C6673] dark:text-[#96A0AC] hover:bg-black/6 dark:hover:bg-white/8'
                }`}
              >
                <Shuffle size={22} />
              </button>

              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => onSkipBy(-15)}
                  aria-label="Back 15 seconds"
                  className="hidden sm:flex min-w-[50px] min-h-[50px] rounded-xl items-center justify-center text-[#3A434E] dark:text-[#CBD3DC] hover:bg-black/6 dark:hover:bg-white/8 active:scale-95 cursor-pointer transition-all"
                  title="Back 15s"
                >
                  <div className="relative flex items-center justify-center">
                    <RotateCcw size={24} strokeWidth={1.9} />
                    <span className="absolute text-[9px] font-mono font-semibold mt-0.5">15</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onPrev}
                  aria-label="Previous track"
                  className="min-w-[56px] min-h-[56px] rounded-2xl bg-black/5 dark:bg-white/[0.06] hover:bg-black/10 dark:hover:bg-white/12 text-[#11151B] dark:text-[#F4F6F8] flex items-center justify-center active:scale-95 cursor-pointer transition-all"
                >
                  <SkipBack size={26} fill="currentColor" />
                </button>

                <button
                  type="button"
                  onClick={onTogglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="min-w-[74px] min-h-[74px] sm:min-w-[80px] sm:min-h-[80px] rounded-2xl bg-[var(--rd-accent)] hover:bg-[var(--rd-accent-hover)] text-[var(--rd-accent-text)] flex items-center justify-center active:scale-95 cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--rd-accent)]"
                  style={{ boxShadow: '0 10px 24px -6px var(--rd-accent-glow)' }}
                >
                  {isPlaying ? (
                    <Pause size={34} fill="currentColor" />
                  ) : (
                    <Play size={34} fill="currentColor" className="ml-1" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Next track"
                  className="min-w-[56px] min-h-[56px] rounded-2xl bg-black/5 dark:bg-white/[0.06] hover:bg-black/10 dark:hover:bg-white/12 text-[#11151B] dark:text-[#F4F6F8] flex items-center justify-center active:scale-95 cursor-pointer transition-all"
                >
                  <SkipForward size={26} fill="currentColor" />
                </button>

                <button
                  type="button"
                  onClick={() => onSkipBy(30)}
                  aria-label="Forward 30 seconds"
                  className="hidden sm:flex min-w-[50px] min-h-[50px] rounded-xl items-center justify-center text-[#3A434E] dark:text-[#CBD3DC] hover:bg-black/6 dark:hover:bg-white/8 active:scale-95 cursor-pointer transition-all"
                  title="Forward 30s"
                >
                  <div className="relative flex items-center justify-center">
                    <RotateCw size={24} strokeWidth={1.9} />
                    <span className="absolute text-[9px] font-mono font-semibold mt-0.5">30</span>
                  </div>
                </button>
              </div>

              <button
                type="button"
                onClick={onCycleRepeat}
                aria-label={`Repeat mode: ${repeat}`}
                className={`min-w-[48px] min-h-[48px] rounded-xl flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rd-accent)] ${
                  repeat !== 'off'
                    ? 'text-[var(--rd-accent-ink-light)] dark:text-[var(--rd-accent-ink-dark)] bg-[var(--rd-accent-soft)]'
                    : 'text-[#5C6673] dark:text-[#96A0AC] hover:bg-black/6 dark:hover:bg-white/8'
                }`}
              >
                {repeat === 'one' ? <Repeat1 size={22} /> : <Repeat size={22} />}
              </button>
            </div>

            {/* Volume Control */}
            <div className="flex items-center gap-3 pb-7 border-b border-black/8 dark:border-white/8">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className="min-w-[44px] min-h-[44px] -ml-2 rounded-xl flex items-center justify-center text-[#4B5563] dark:text-[#A3AEB9] hover:bg-black/6 dark:hover:bg-white/8 cursor-pointer transition-colors"
              >
                {muted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Volume"
                className="aaos-slider flex-1 max-w-xs"
                style={{
                  background: `linear-gradient(to right, var(--rd-accent) ${volumePct}%, rgba(128,136,148,0.28) ${volumePct}%)`,
                  height: '8px',
                  borderRadius: '9999px',
                }}
              />
              <span className="w-10 text-right font-mono tabular-nums text-xs text-[#6B7583] dark:text-[#8E98A6]">
                {volumePct}%
              </span>
            </div>

            {/* Up Next Peek */}
            <div className="pt-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-[#3A434E] dark:text-[#C5CED8]">
                  Up Next
                </h2>
                <button
                  type="button"
                  onClick={onOpenQueueTab}
                  className="min-h-[36px] px-2 -mr-2 text-sm font-medium text-[var(--rd-accent-ink-light)] dark:text-[var(--rd-accent-ink-dark)] hover:underline cursor-pointer"
                >
                  Open Queue
                </button>
              </div>

              {upcomingTracks.length === 0 ? (
                <p className="text-sm text-[#6B7583] dark:text-[#7E8997]">
                  End of queue.{' '}
                  <button
                    type="button"
                    onClick={onOpenFoldersTab}
                    className="text-[var(--rd-accent-ink-light)] dark:text-[var(--rd-accent-ink-dark)] hover:underline cursor-pointer font-medium"
                  >
                    Add a folder
                  </button>{' '}
                  to keep listening.
                </p>
              ) : (
                <div className="divide-y divide-black/6 dark:divide-white/6">
                  {upcomingTracks.map(({ track, index }) => (
                    <button
                      key={`${track.id}-${index}`}
                      type="button"
                      onClick={() => onJumpToIndex(index)}
                      className="w-full min-h-[58px] py-2 px-2 -mx-2 rounded-xl flex items-center gap-3.5 text-left hover:bg-black/4 dark:hover:bg-white/[0.04] cursor-pointer transition-colors"
                    >
                      <AlbumArtwork
                        src={track.artworkUrl}
                        alt={track.album}
                        cropFrame={track.cropArtwork}
                        iconSize={16}
                        className="w-11 h-11 rounded-lg shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[#11151B] dark:text-[#F4F6F8] truncate">
                          {track.title}
                        </div>
                        <div className="text-xs text-[#5C6673] dark:text-[#8E98A6] truncate">
                          {track.artist}
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          {track.album}
                        </div>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-[#6B7583] dark:text-[#7E8997] shrink-0">
                        {track.duration > 0 ? formatTime(track.duration) : '--:--'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
