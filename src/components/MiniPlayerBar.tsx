import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { TrackItem } from '../types/audio';
import { formatTime } from '../utils/format';
import { AlbumArtwork } from './AlbumArtwork';

interface MiniPlayerBarProps {
  track: TrackItem;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (timeSec: number) => void;
  onOpenNowPlaying: () => void;
}

export function MiniPlayerBar({
  track,
  isPlaying,
  currentTime,
  duration,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onOpenNowPlaying,
}: MiniPlayerBarProps) {
  const safeDur = duration || track.duration || 1;
  const pct = Math.max(0, Math.min(100, (currentTime / safeDur) * 100));

  return (
    <div className="shrink-0 relative bg-white dark:bg-[#111419] border-t border-black/10 dark:border-white/10">
      {/* Interactive top edge progress line */}
      <button
        type="button"
        aria-label="Seek playback position"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          onSeek(ratio * safeDur);
        }}
        className="w-full h-3 -mt-1.5 flex items-center cursor-pointer group"
      >
        <div className="w-full h-[3px] group-hover:h-[5px] transition-all bg-black/10 dark:bg-white/12 overflow-hidden">
          <div
            className="h-full bg-[var(--rd-accent)]"
            style={{ width: `${pct}%` }}
          />
        </div>
      </button>

      <div className="h-[68px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onOpenNowPlaying}
          className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer rounded-lg py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rd-accent)]"
        >
          <AlbumArtwork
            src={track.artworkUrl}
            alt={track.album}
            cropFrame={track.cropArtwork}
            iconSize={20}
            className="w-12 h-12 rounded-lg shrink-0 shadow-sm"
          />
          <div className="min-w-0 flex-1">
            <div className="text-sm sm:text-base font-semibold text-[#11151B] dark:text-[#F4F6F8] truncate">
              {track.title}
            </div>
            <div className="text-xs sm:text-sm text-[#5C6673] dark:text-[#96A0AC] truncate">
              {track.artist}
              <span className="mx-1.5 opacity-60" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[11px] sm:text-xs">
                {formatTime(currentTime)} / {formatTime(safeDur)}
              </span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous track"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#3A434E] dark:text-[#CBD3DC] hover:bg-black/6 dark:hover:bg-white/8 active:scale-95 cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-[var(--rd-accent)]"
          >
            <SkipBack size={22} fill="currentColor" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="min-w-[48px] min-h-[48px] rounded-xl bg-[var(--rd-accent)] hover:bg-[var(--rd-accent-hover)] text-[var(--rd-accent-text)] flex items-center justify-center active:scale-95 cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rd-accent)]"
          >
            {isPlaying ? (
              <Pause size={22} fill="currentColor" />
            ) : (
              <Play size={22} fill="currentColor" className="ml-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next track"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#3A434E] dark:text-[#CBD3DC] hover:bg-black/6 dark:hover:bg-white/8 active:scale-95 cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-[var(--rd-accent)]"
          >
            <SkipForward size={22} fill="currentColor" />
          </button>
        </div>
      </div>
    </div>
  );
}
