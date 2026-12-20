import {
  Check,
  FolderOpen,
  HardDrive,
  Moon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  LibrarySource,
  SavedPlaybackState,
  ThemePreference,
} from '../types/audio';
import {
  ACCENT_PRESETS,
  AccentSelection,
  DEFAULT_ACCENT_HEX,
  DEFAULT_ACCENT_ID,
} from '../utils/accent';
import { formatRelativeTime, formatTime } from '../utils/format';
import { AlbumArtwork } from './AlbumArtwork';

interface StorageViewProps {
  source: LibrarySource;
  rootFolderName: string;
  trackCount: number;
  folderCount: number;
  artworkTrackCount: number;
  hasSavedDirHandle: boolean;
  savedDirHandleName: string | null;
  lastSavedSnapshot: SavedPlaybackState | null;
  isScanning: boolean;
  scanProgress: { scanned: number; total: number; currentFile: string } | null;
  theme: ThemePreference;
  accent: AccentSelection;
  onOpenLocalPicker: () => void;
  onReconnectSavedHandle: () => void;
  onUseSampleLibrary: () => void;
  onPauseAndSave: () => void;
  onResumePlayback: () => void;
  onClearSavedResume: () => void;
  onThemeChange: (theme: ThemePreference) => void;
  onAccentChange: (accent: AccentSelection) => void;
}

export function StorageView({
  source,
  rootFolderName,
  trackCount,
  folderCount,
  artworkTrackCount,
  hasSavedDirHandle,
  savedDirHandleName,
  lastSavedSnapshot,
  isScanning,
  scanProgress,
  theme,
  accent,
  onOpenLocalPicker,
  onReconnectSavedHandle,
  onUseSampleLibrary,
  onPauseAndSave,
  onResumePlayback,
  onClearSavedResume,
  onThemeChange,
  onAccentChange,
}: StorageViewProps) {
  return (
    <div className="h-full overflow-y-auto cockpit-scroll">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 lg:px-10 py-6 pb-10 space-y-8">
        {/* Heading */}
        <div className="pb-5 border-b border-black/8 dark:border-white/8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#11151B] dark:text-[#F4F6F8]">
            Storage & Resume
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#5C6673] dark:text-[#96A0AC]">
            Manage internal storage folders, saved playback position, and cabin display lighting.
          </p>
        </div>

        {/* Connected Music Storage */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-[#5C6673] dark:text-[#8E98A6]">
            Music Source
          </h2>
          <div className="rounded-2xl bg-white dark:bg-[#14171D] border border-black/8 dark:border-white/8 p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-start gap-4 min-w-0">
                <div className="w-14 h-14 rounded-2xl bg-[var(--rd-accent-soft)] text-[var(--rd-accent-ink-light)] dark:text-[var(--rd-accent-ink-dark)] flex items-center justify-center shrink-0">
                  <HardDrive size={26} />
                </div>
                <div className="min-w-0">
                  <div className="text-lg font-semibold text-[#11151B] dark:text-[#F4F6F8] truncate">
                    {rootFolderName}
                  </div>
                  <div className="mt-1 text-sm text-[#5C6673] dark:text-[#96A0AC] flex flex-wrap items-center gap-2">
                    <span>
                      {source === 'local'
                        ? 'Local device folder'
                        : 'Built-in sample library'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{folderCount} folders</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{trackCount} tracks</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {artworkTrackCount} with album art
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenLocalPicker}
                  disabled={isScanning}
                  className="min-h-[48px] px-5 rounded-xl bg-[var(--rd-accent)] hover:bg-[var(--rd-accent-hover)] disabled:opacity-60 text-[var(--rd-accent-text)] font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <FolderOpen size={18} />
                  {isScanning ? 'Scanning…' : 'Select Local Folder'}
                </button>
                {source === 'local' && (
                  <button
                    type="button"
                    onClick={onUseSampleLibrary}
                    disabled={isScanning}
                    className="min-h-[48px] px-4 rounded-xl bg-black/5 dark:bg-white/[0.06] hover:bg-black/10 dark:hover:bg-white/12 text-sm font-semibold text-[#11151B] dark:text-[#F4F6F8] cursor-pointer transition-colors"
                  >
                    Use Sample Library
                  </button>
                )}
              </div>
            </div>

            {isScanning && scanProgress && (
              <div className="mt-5 pt-4 border-t border-black/8 dark:border-white/8">
                <div className="flex items-center justify-between text-xs sm:text-sm mb-2">
                  <span className="text-[#3A434E] dark:text-[#CBD3DC] truncate pr-4">
                    Reading tags & album art: {scanProgress.currentFile}
                  </span>
                  <span className="font-mono tabular-nums text-[#5C6673] dark:text-[#8E98A6] shrink-0">
                    {scanProgress.scanned} / {scanProgress.total}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[var(--rd-accent)] transition-all duration-150"
                    style={{
                      width: `${Math.round(
                        (scanProgress.scanned / Math.max(1, scanProgress.total)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {hasSavedDirHandle && source !== 'local' && (
              <div className="mt-5 pt-4 border-t border-black/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-[#3A434E] dark:text-[#CBD3DC]">
                  Previously connected folder:{' '}
                  <span className="font-semibold text-[#11151B] dark:text-[#F4F6F8]">
                    {savedDirHandleName || 'Saved Folder'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onReconnectSavedHandle}
                  className="min-h-[44px] px-4 rounded-xl bg-black/6 dark:bg-white/[0.08] hover:bg-black/12 dark:hover:bg-white/14 text-sm font-semibold text-[#11151B] dark:text-[#F4F6F8] flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <RefreshCw size={16} />
                  Reconnect Folder
                </button>
              </div>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[#6B7583] dark:text-[#8E98A6]">
            Reads MP3, FLAC, M4A, WAV, OGG, and Opus directly on-device. Embedded ID3 / MP4
            covers and folder artwork (cover.jpg, folder.jpg, album.png) are detected automatically.
          </p>
        </section>

        {/* Saved Resume Snapshot */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-[#5C6673] dark:text-[#8E98A6]">
            Last Saved Position
          </h2>
          <div className="rounded-2xl bg-white dark:bg-[#14171D] border border-black/8 dark:border-white/8 p-5 sm:p-6">
            {lastSavedSnapshot && lastSavedSnapshot.currentTrackTitle ? (
              <div className="space-y-5">
                <div className="flex items-center gap-4 min-w-0">
                  <AlbumArtwork
                    src={lastSavedSnapshot.currentArtworkUrl}
                    alt={lastSavedSnapshot.currentTrackAlbum || 'Saved track'}
                    iconSize={22}
                    className="w-16 h-16 rounded-xl shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-base sm:text-lg font-semibold text-[#11151B] dark:text-[#F4F6F8] truncate">
                      {lastSavedSnapshot.currentTrackTitle}
                    </div>
                    <div className="text-sm text-[#5C6673] dark:text-[#96A0AC] truncate">
                      {lastSavedSnapshot.currentTrackArtist}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {lastSavedSnapshot.currentFolderPath || 'Root folder'}
                    </div>
                    <div className="mt-1 text-xs font-mono tabular-nums text-[#6B7583] dark:text-[#8E98A6]">
                      {formatTime(lastSavedSnapshot.currentTime)} /{' '}
                      {formatTime(lastSavedSnapshot.duration)}
                      <span className="mx-2 font-sans opacity-60" aria-hidden="true">·</span>
                      <span className="font-sans">
                        {lastSavedSnapshot.queueIds.length} in queue
                      </span>
                      <span className="mx-2 font-sans opacity-60" aria-hidden="true">·</span>
                      <span className="font-sans">
                        Saved {formatRelativeTime(lastSavedSnapshot.savedAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-black/8 dark:border-white/8">
                  <button
                    type="button"
                    onClick={onResumePlayback}
                    className="min-h-[46px] px-5 rounded-xl bg-[var(--rd-accent)] hover:bg-[var(--rd-accent-hover)] text-[var(--rd-accent-text)] font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Play size={16} fill="currentColor" />
                    Resume Now
                  </button>
                  <button
                    type="button"
                    onClick={onPauseAndSave}
                    className="min-h-[46px] px-4 rounded-xl bg-black/5 dark:bg-white/[0.06] hover:bg-black/10 dark:hover:bg-white/12 text-sm font-semibold text-[#11151B] dark:text-[#F4F6F8] flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Pause size={16} />
                    Pause & Save Position
                  </button>
                  <button
                    type="button"
                    onClick={onClearSavedResume}
                    className="min-h-[46px] px-4 rounded-xl text-sm font-semibold text-[#5C6673] dark:text-[#96A0AC] hover:bg-red-500/12 hover:text-red-600 dark:hover:text-red-400 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Trash2 size={16} />
                    Clear Saved Position
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 text-sm text-[#5C6673] dark:text-[#96A0AC]">
                <RotateCcw size={18} className="shrink-0" />
                <span>
                  Start playing any track and RoadDeck will automatically bookmark your exact
                  timestamp and queue every second so it picks back up on your next drive.
                </span>
              </div>
            )}
          </div>
        </section>

        {/* Display Appearance */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-[#5C6673] dark:text-[#8E98A6]">
            Cabin Display Theme
          </h2>
          <div className="inline-flex items-center gap-1 p-1.5 rounded-2xl bg-black/[0.05] dark:bg-white/[0.06]">
            {(
              [
                { id: 'night', label: 'Night', icon: Moon },
                { id: 'day', label: 'Day', icon: Sun },
                { id: 'auto', label: 'Auto', icon: RefreshCw },
              ] as { id: ThemePreference; label: string; icon: typeof Moon }[]
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onThemeChange(id)}
                className={`min-h-[44px] px-5 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                  theme === id
                    ? 'bg-white dark:bg-[#1E232B] text-[#11151B] dark:text-[#F4F6F8] shadow-sm'
                    : 'text-[#5C6673] dark:text-[#8E98A6] hover:text-[#11151B] dark:hover:text-[#F4F6F8]'
                }`}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>
        </section>
        {/* Accent Color Preference */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#5C6673] dark:text-[#8E98A6]">
              Accent Color
            </h2>
            {accent.hex !== DEFAULT_ACCENT_HEX && (
              <button
                type="button"
                onClick={() =>
                  onAccentChange({ id: DEFAULT_ACCENT_ID, hex: DEFAULT_ACCENT_HEX })
                }
                className="text-xs font-semibold text-[var(--rd-accent-ink-light)] dark:text-[var(--rd-accent-ink-dark)] hover:underline cursor-pointer"
              >
                Reset to icon color
              </button>
            )}
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#14171D] border border-black/8 dark:border-white/8 p-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {ACCENT_PRESETS.map((preset) => {
                const isSelected = accent.id === preset.id || accent.hex === preset.hex;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onAccentChange({ id: preset.id, hex: preset.hex })}
                    aria-pressed={isSelected}
                    className={`min-h-[52px] px-3.5 rounded-xl border flex items-center gap-3 text-left cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-[var(--rd-accent)] ${
                      isSelected
                        ? 'border-[var(--rd-accent)] bg-[var(--rd-accent-soft)]'
                        : 'border-black/8 dark:border-white/8 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center shadow-inner"
                      style={{ backgroundColor: preset.hex }}
                    >
                      {isSelected && (
                        <Check
                          size={15}
                          strokeWidth={2.75}
                          className={
                            preset.id === 'amber' || preset.id === 'coral' || preset.id === 'emerald' || preset.id === 'ice'
                              ? 'text-[#11151B]'
                              : 'text-white'
                          }
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#11151B] dark:text-[#F4F6F8] truncate">
                        {preset.label}
                      </span>
                      {preset.isDefault && (
                        <span className="block text-[11px] text-[#6B7583] dark:text-[#8E98A6]">
                          Default
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}

              {/* Custom color picker */}
              <label
                className={`min-h-[52px] px-3.5 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                  accent.id === 'custom'
                    ? 'border-[var(--rd-accent)] bg-[var(--rd-accent-soft)]'
                    : 'border-black/8 dark:border-white/8 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-full shrink-0 border border-black/15 dark:border-white/20 overflow-hidden relative"
                  style={{
                    backgroundColor:
                      accent.id === 'custom' ? accent.hex : undefined,
                    backgroundImage:
                      accent.id === 'custom'
                        ? undefined
                        : 'conic-gradient(#018AFD, #10B981, #E8922D, #F97352, #8B7AF5, #018AFD)',
                  }}
                >
                  <input
                    type="color"
                    aria-label="Choose custom accent color"
                    value={accent.hex}
                    onChange={(e) =>
                      onAccentChange({
                        id: 'custom',
                        hex: e.target.value.toUpperCase(),
                      })
                    }
                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-[#11151B] dark:text-[#F4F6F8] truncate">
                    Custom
                  </span>
                  <span className="block text-[11px] font-mono text-[#6B7583] dark:text-[#8E98A6]">
                    {accent.hex}
                  </span>
                </span>
              </label>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-[#6B7583] dark:text-[#8E98A6]">
            Defaults to the app icon blue (#018AFD) and applies immediately across controls,
            progress bars, and active highlights.
          </p>
        </section>
      </div>
    </div>
  );
}
