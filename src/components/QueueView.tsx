import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Play,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { TrackItem } from '../types/audio';
import { formatTime, formatTotalDuration } from '../utils/format';
import { AlbumArtwork } from './AlbumArtwork';

interface QueueViewProps {
  queueTracks: TrackItem[];
  queueIndex: number;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onJumpToIndex: (idx: number) => void;
  onRemoveIndex: (idx: number) => void;
  onMoveItem: (fromIdx: number, toIdx: number) => void;
  onShuffleUpcoming: () => void;
  onClearUpcoming: () => void;
  onOpenFolders: () => void;
  onOpenNowPlaying: () => void;
}

export function QueueView({
  queueTracks,
  queueIndex,
  currentTime,
  duration,
  isPlaying,
  onJumpToIndex,
  onRemoveIndex,
  onMoveItem,
  onShuffleUpcoming,
  onClearUpcoming,
  onOpenFolders,
  onOpenNowPlaying,
}: QueueViewProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const currentTrack =
    queueIndex >= 0 && queueIndex < queueTracks.length ? queueTracks[queueIndex] : null;
  const upcomingEntries = queueTracks
    .map((track, index) => ({ track, index }))
    .filter((entry) => entry.index > queueIndex);
  const earlierEntries = queueTracks
    .map((track, index) => ({ track, index }))
    .filter((entry) => entry.index < queueIndex);

  const remainingDuration =
    Math.max(0, (duration || currentTrack?.duration || 0) - currentTime) +
    upcomingEntries.reduce((sum, entry) => sum + (entry.track.duration || 0), 0);

  if (queueTracks.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center">
        <h1 className="text-2xl font-semibold text-[#11151B] dark:text-[#F4F6F8] mb-2">
          Your play queue is empty
        </h1>
        <p className="text-sm sm:text-base text-[#5C6673] dark:text-[#96A0AC] mb-7 max-w-md">
          Open any folder to play it right away or queue individual tracks for your drive.
        </p>
        <button
          type="button"
          onClick={onOpenFolders}
          className="min-h-[48px] px-6 rounded-xl bg-[var(--rd-accent)] hover:bg-[var(--rd-accent-hover)] text-[var(--rd-accent-text)] font-semibold text-sm cursor-pointer"
        >
          Browse Folders
        </button>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto cockpit-scroll">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 lg:px-10 py-6 pb-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-black/8 dark:border-white/8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#11151B] dark:text-[#F4F6F8]">
              Play Queue
            </h1>
            <div className="mt-1.5 flex items-center gap-2 text-sm text-[#5C6673] dark:text-[#96A0AC]">
              <span className="tabular-nums">
                {upcomingEntries.length} upcoming
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs sm:text-sm tabular-nums">
                {formatTotalDuration(remainingDuration)} remaining
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onShuffleUpcoming}
              disabled={upcomingEntries.length < 2}
              className="min-h-[44px] px-4 rounded-xl bg-black/5 dark:bg-white/[0.06] hover:bg-black/10 dark:hover:bg-white/12 disabled:opacity-40 text-sm font-semibold text-[#11151B] dark:text-[#F4F6F8] flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <Shuffle size={16} />
              Shuffle Upcoming
            </button>
            <button
              type="button"
              onClick={onClearUpcoming}
              disabled={upcomingEntries.length === 0}
              className="min-h-[44px] px-4 rounded-xl bg-black/5 dark:bg-white/[0.06] hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-40 text-sm font-semibold text-[#3A434E] dark:text-[#CBD3DC] flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <Trash2 size={16} />
              Clear Upcoming
            </button>
          </div>
        </div>

        {/* Now Playing Pinned Track */}
        {currentTrack && (
          <section className="pt-6 mb-7">
            <h2 className="text-sm font-semibold text-[#5C6673] dark:text-[#8E98A6] mb-3">
              Now Playing
            </h2>
            <button
              type="button"
              onClick={onOpenNowPlaying}
              className="w-full text-left p-4 rounded-2xl bg-[var(--rd-accent-soft)] border border-[var(--rd-accent-border)] flex items-center gap-4 cursor-pointer hover:bg-[var(--rd-accent-soft-strong)] transition-colors"
            >
              <AlbumArtwork
                src={currentTrack.artworkUrl}
                alt={currentTrack.album}
                cropFrame={currentTrack.cropArtwork}
                iconSize={22}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-base sm:text-lg font-semibold text-[#11151B] dark:text-[#F4F6F8] truncate">
                  {currentTrack.title}
                </div>
                <div className="text-sm text-[#5C6673] dark:text-[#A3AEB9] truncate">
                  {currentTrack.artist}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {currentTrack.album}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-medium text-[var(--rd-accent-ink-light)] dark:text-[var(--rd-accent-ink-dark)]">
                  {isPlaying ? 'Playing' : 'Paused'}
                </div>
                <div className="text-xs sm:text-sm font-mono tabular-nums text-[#5C6673] dark:text-[#96A0AC]">
                  {formatTime(currentTime)} /{' '}
                  {formatTime(duration || currentTrack.duration)}
                </div>
              </div>
            </button>
          </section>
        )}

        {/* Up Next */}
        <section className="mb-8">
          <h2 className="text-sm font-semibold text-[#5C6673] dark:text-[#8E98A6] mb-3">
            Up Next
          </h2>
          {upcomingEntries.length === 0 ? (
            <div className="py-8 px-5 rounded-2xl border border-dashed border-black/15 dark:border-white/15 text-sm text-[#5C6673] dark:text-[#8E98A6] flex flex-wrap items-center justify-between gap-3">
              <span>No more tracks queued after the current song.</span>
              <button
                type="button"
                onClick={onOpenFolders}
                className="min-h-[40px] px-4 rounded-xl bg-black/6 dark:bg-white/8 text-[#11151B] dark:text-[#F4F6F8] font-semibold cursor-pointer"
              >
                Add from Folders
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-[#14171D] border border-black/8 dark:border-white/8 divide-y divide-black/6 dark:divide-white/6 overflow-hidden">
              {upcomingEntries.map(({ track, index }, pos) => {
                const isDragOver = dragOverIndex === index && dragIndex !== index;
                return (
                  <div
                    key={`${track.id}-${index}`}
                    draggable
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverIndex(index);
                    }}
                    onDragLeave={() => {
                      if (dragOverIndex === index) setDragOverIndex(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIndex !== null && dragIndex !== index) {
                        onMoveItem(dragIndex, index);
                      }
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    className={`min-h-[68px] px-2.5 sm:px-4 py-2 flex items-center gap-2 sm:gap-3 transition-colors ${
                      isDragOver
                        ? 'bg-[var(--rd-accent-soft-strong)]'
                        : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <span
                      className="hidden sm:flex text-[#7E8997] cursor-grab active:cursor-grabbing px-1"
                      aria-hidden="true"
                    >
                      <GripVertical size={18} />
                    </span>

                    <button
                      type="button"
                      onClick={() => onJumpToIndex(index)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer rounded-lg py-1"
                    >
                      <AlbumArtwork
                        src={track.artworkUrl}
                        alt={track.album}
                        cropFrame={track.cropArtwork}
                        iconSize={16}
                        className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm sm:text-base font-semibold text-[#11151B] dark:text-[#F4F6F8] truncate">
                          {track.title}
                        </div>
                        <div className="text-xs sm:text-sm text-[#5C6673] dark:text-[#8E98A6] truncate">
                          {track.artist}
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          {track.folderPath || 'Internal Storage'}
                        </div>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-[#6B7583] dark:text-[#8E98A6] shrink-0">
                        {track.duration > 0 ? formatTime(track.duration) : '--:--'}
                      </span>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onMoveItem(index, index - 1)}
                        disabled={pos === 0}
                        aria-label={`Move ${track.title} up`}
                        className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5C6673] dark:text-[#96A0AC] hover:bg-black/6 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowUp size={17} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveItem(index, index + 1)}
                        disabled={pos === upcomingEntries.length - 1}
                        aria-label={`Move ${track.title} down`}
                        className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5C6673] dark:text-[#96A0AC] hover:bg-black/6 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowDown size={17} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveIndex(index)}
                        aria-label={`Remove ${track.title} from queue`}
                        className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5C6673] dark:text-[#96A0AC] hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Earlier in Queue */}
        {earlierEntries.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-[#5C6673] dark:text-[#8E98A6] mb-3">
              Previously Played
            </h2>
            <div className="divide-y divide-black/6 dark:divide-white/6">
              {earlierEntries.map(({ track, index }) => (
                <button
                  key={`${track.id}-${index}`}
                  type="button"
                  onClick={() => onJumpToIndex(index)}
                  className="w-full min-h-[58px] px-2 -mx-2 rounded-xl flex items-center gap-3 text-left opacity-75 hover:opacity-100 hover:bg-black/[0.03] dark:hover:bg-white/[0.03] cursor-pointer transition-all"
                >
                  <AlbumArtwork
                    src={track.artworkUrl}
                    alt={track.album}
                    cropFrame={track.cropArtwork}
                    iconSize={15}
                    className="w-10 h-10 rounded-lg shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[#11151B] dark:text-[#E6EBF0] truncate">
                      {track.title}
                    </div>
                    <div className="text-xs text-[#5C6673] dark:text-[#8E98A6] truncate">
                      {track.artist}
                    </div>
                  </div>
                  <Play size={14} className="text-[#7E8997] shrink-0" />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
