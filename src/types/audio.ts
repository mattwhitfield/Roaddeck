export type NavTab = 'now-playing' | 'folders' | 'queue' | 'storage';

export type RepeatMode = 'off' | 'all' | 'one';

export type ThemePreference = 'night' | 'day' | 'auto';

export type LibrarySource = 'sample' | 'local';

export type SortOption = 'track' | 'title' | 'artist' | 'duration';

export interface SampleSynthConfig {
  bpm: number;
  baseFreq: number;
  chords: number[][];
  mood: 'warm' | 'bright' | 'ambient' | 'driving' | 'vinyl';
  durationSec: number;
}

export interface TrackItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  trackNumber?: number;
  year?: string;
  duration: number;
  format: string;
  fileSize?: number;
  /** Full virtual path like "Music/Night Highway/01 Coastal Rain.mp3" */
  path: string;
  /** Parent folder path like "Music/Night Highway" (empty string for root) */
  folderPath: string;
  fileName: string;
  /** Resolved image URL (embedded art, folder cover art, or bundled sample asset) */
  artworkUrl?: string;
  /** True if the image has a slight outer frame that should be subtly zoomed */
  cropArtwork?: boolean;
  /** Source of album art for informational display */
  artworkSource?: 'embedded' | 'folder' | 'bundled' | 'generated' | 'custom';
  /** Accent hex used for subtle ambient tint behind album cover */
  accentColor?: string;
  /** Reference to a live File object for local uploads / directory picker */
  file?: File;
  /** Lazy handle getter when loaded via File System Access API */
  fileHandle?: FileSystemFileHandle;
  /** Sample synthesis definition so built-in tracks play real music */
  synth?: SampleSynthConfig;
  source: LibrarySource;
}

export interface FolderNode {
  path: string;
  name: string;
  parentPath: string | null;
  subfolders: string[];
  trackIds: string[];
  coverUrl?: string;
  cropCover?: boolean;
}

export interface QueueSnapshotItem {
  id: string;
  path: string;
  title: string;
  artist: string;
}

export interface SavedPlaybackState {
  version: number;
  source: LibrarySource;
  currentTrackId: string | null;
  currentTrackPath: string | null;
  currentTrackTitle: string | null;
  currentTrackArtist: string | null;
  currentTrackAlbum: string | null;
  currentFolderPath: string | null;
  currentArtworkUrl?: string | null;
  currentTime: number;
  duration: number;
  queueIds: string[];
  queuePaths: string[];
  queueIndex: number;
  shuffle: boolean;
  repeat: RepeatMode;
  volume: number;
  muted: boolean;
  resumeAutoHint: boolean;
  savedAt: number;
  rootFolderName: string;
}

export interface ToastNotice {
  id: number;
  message: string;
}
