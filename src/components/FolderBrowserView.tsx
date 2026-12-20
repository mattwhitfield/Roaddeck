import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Image as ImageIcon,
  ListEnd,
  ListPlus,
  Play,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { FolderNode, SortOption, TrackItem } from '../types/audio';
import {
  formatTime,
  formatTotalDuration,
  naturalCompare,
} from '../utils/format';
import { getTracksInFolderRecursive } from '../services/sampleLibrary';
import { AlbumArtwork } from './AlbumArtwork';
import { FolderWaveformIcon } from './FolderWaveformIcon';

interface FolderBrowserViewProps {
  folders: Record<string, FolderNode>;
  tracks: TrackItem[];
  currentFolderPath: string;
  currentTrackId: string | null;
  isPlaying: boolean;
  rootFolderName: string;
  onNavigateFolder: (folderPath: string) => void;
  onPlayFolder: (folderTracks: TrackItem[], label: string, startIndex?: number) => void;
  onEnqueueTracks: (tracks: TrackItem[], label?: string) => void;
  onPlayNext: (track: TrackItem) => void;
  onOpenLocalPicker: () => void;
  onChangeFolderArt: (folderPath: string, folderName: string) => void;
}

export function FolderBrowserView({
  folders,
  tracks,
  currentFolderPath,
  currentTrackId,
  isPlaying,
  rootFolderName,
  onNavigateFolder,
  onPlayFolder,
  onEnqueueTracks,
  onPlayNext,
  onOpenLocalPicker,
  onChangeFolderArt,
}: FolderBrowserViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('track');

  const trackMap = useMemo(() => {
    const map = new Map<string, TrackItem>();
    for (const t of tracks) map.set(t.id, t);
    return map;
  }, [tracks]);

  const activeNode = folders[currentFolderPath] || folders[''];

  const breadcrumbs = useMemo(() => {
    const items: { label: string; path: string }[] = [
      { label: rootFolderName || 'Internal Storage', path: '' },
    ];
    if (!currentFolderPath) return items;
    const parts = currentFolderPath.split('/').filter(Boolean);
    let acc = '';
    for (const part of parts) {
      acc = acc ? `${acc}/${part}` : part;
      items.push({ label: part, path: acc });
    }
    return items;
  }, [currentFolderPath, rootFolderName]);

  const currentFolderRecursiveTracks = useMemo(
    () => getTracksInFolderRecursive(activeNode?.path ?? '', folders, trackMap),
    [activeNode?.path, folders, trackMap]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const subfolders = useMemo(() => {
    if (!activeNode) return [];
    const nodes = activeNode.subfolders
      .map((p) => folders[p])
      .filter((n): n is FolderNode => Boolean(n));
    if (!normalizedQuery) return nodes;
    return nodes.filter((node) => {
      if (node.name.toLowerCase().includes(normalizedQuery)) return true;
      const nested = getTracksInFolderRecursive(node.path, folders, trackMap);
      return nested.some(
        (t) =>
          t.title.toLowerCase().includes(normalizedQuery) ||
          t.artist.toLowerCase().includes(normalizedQuery) ||
          t.album.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [activeNode, folders, normalizedQuery, trackMap]);

  const directTracks = useMemo(() => {
    if (!activeNode) return [];
    const list = activeNode.trackIds
      .map((id) => trackMap.get(id))
      .filter((t): t is TrackItem => Boolean(t));

    const filtered = normalizedQuery
      ? list.filter(
          (t) =>
            t.title.toLowerCase().includes(normalizedQuery) ||
            t.artist.toLowerCase().includes(normalizedQuery) ||
            t.album.toLowerCase().includes(normalizedQuery) ||
            t.fileName.toLowerCase().includes(normalizedQuery)
        )
      : list;

    return [...filtered].sort((a, b) => {
      if (sortBy === 'title') return naturalCompare(a.title, b.title);
      if (sortBy === 'artist') return naturalCompare(a.artist, b.artist) || naturalCompare(a.title, b.title);
      if (sortBy === 'duration') return (b.duration || 0) - (a.duration || 0);
      if (a.trackNumber != null && b.trackNumber != null && a.trackNumber !== b.trackNumber) {
        return a.trackNumber - b.trackNumber;
      }
      return naturalCompare(a.fileName, b.fileName);
    });
  }, [activeNode, trackMap, normalizedQuery, sortBy]);

  const totalCurrentDuration = useMemo(
    () => currentFolderRecursiveTracks.reduce((sum, t) => sum + (t.duration || 0), 0),
    [currentFolderRecursiveTracks]
  );

  if (!activeNode) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center">
        <FolderOpen size={40} className="text-[#74808E] mb-4" />
        <h1 className="text-xl font-semibold text-[#11151B] dark:text-[#F4F6F8] mb-2">
          No music folders loaded
        </h1>
        <p className="text-sm text-[#5C6673] dark:text-[#96A0AC] mb-6 max-w-sm">
          Choose a folder from your device or internal storage to browse music and album art.
        </p>
        <button
          type="button"
          onClick={onOpenLocalPicker}
          className="min-h-[48px] px-6 rounded-xl bg-[var(--rd-accent)] hover:bg-[var(--rd-accent-hover)] text-[var(--rd-accent-text)] font-semibold text-sm cursor-pointer transition-colors"
        >
          Open Folder
        </button>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto cockpit-scroll">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 pb-10">
        {/* Breadcrumb Row */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-4">
          {activeNode.parentPath !== null && (
            <button
              type="button"
              onClick={() => onNavigateFolder(activeNode.parentPath ?? '')}
              aria-label="Go to parent folder"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-black/5 dark:bg-white/[0.06] hover:bg-black/10 dark:hover:bg-white/12 flex items-center justify-center text-[#11151B] dark:text-[#F4F6F8] shrink-0 cursor-pointer transition-colors"
            >
              <ChevronLeft size={22} />
            </button>
          )}
          <nav aria-label="Folder path" className="flex items-center gap-1 min-w-0">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <div key={crumb.path || 'root'} className="flex items-center gap-1 shrink-0">
                  {idx > 0 && (
                    <ChevronRight
                      size={16}
                      className="text-[#7E8997] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigateFolder(crumb.path)}
                    disabled={isLast}
                    className={`min-h-[40px] px-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                      isLast
                        ? 'text-[#11151B] dark:text-[#F4F6F8] font-semibold'
                        : 'text-[#5C6673] dark:text-[#8E98A6] hover:text-[#11151B] dark:hover:text-[#F4F6F8] hover:bg-black/5 dark:hover:bg-white/6 cursor-pointer'
                    }`}
                  >
                    {crumb.label}
                  </button>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Folder Header + Primary Folder Actions */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-black/8 dark:border-white/8">
          <div className="flex items-center gap-4 min-w-0">
            {activeNode.subfolders.length > 0 ? (
              <FolderWaveformIcon
                label={activeNode.name}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl shrink-0 border border-black/8 dark:border-white/10 shadow-md"
              />
            ) : (
              <AlbumArtwork
                src={activeNode.coverUrl}
                alt={activeNode.name}
                cropFrame={activeNode.cropCover}
                iconSize={28}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl shrink-0 border border-black/8 dark:border-white/10 shadow-md"
              />
            )}
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#11151B] dark:text-[#F4F6F8] truncate">
                {activeNode.name}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-[#5C6673] dark:text-[#96A0AC]">
                {activeNode.subfolders.length > 0 && (
                  <>
                    <span className="tabular-nums">
                      {activeNode.subfolders.length}{' '}
                      {activeNode.subfolders.length === 1 ? 'folder' : 'folders'}
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="tabular-nums">
                  {currentFolderRecursiveTracks.length}{' '}
                  {currentFolderRecursiveTracks.length === 1 ? 'track' : 'tracks'}
                </span>
                {totalCurrentDuration > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-xs sm:text-sm tabular-nums">
                      {formatTotalDuration(totalCurrentDuration)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {activeNode.subfolders.length === 0 && (
              <button
                type="button"
                onClick={() => onChangeFolderArt(activeNode.path, activeNode.name)}
                className="min-h-[48px] px-4 rounded-xl bg-black/5 dark:bg-white/[0.06] hover:bg-black/10 dark:hover:bg-white/12 text-[#11151B] dark:text-[#F4F6F8] font-semibold text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
              >
                <ImageIcon size={17} />
                Cover Art
              </button>
            )}
            {currentFolderRecursiveTracks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onPlayFolder(currentFolderRecursiveTracks, activeNode.name, 0)
                  }
                  className="min-h-[48px] px-5 rounded-xl bg-[var(--rd-accent)] hover:bg-[var(--rd-accent-hover)] text-[var(--rd-accent-text)] font-semibold text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Play size={18} fill="currentColor" />
                  Play Folder
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onEnqueueTracks(currentFolderRecursiveTracks, activeNode.name)
                  }
                  className="min-h-[48px] px-5 rounded-xl bg-black/6 dark:bg-white/[0.08] hover:bg-black/10 dark:hover:bg-white/14 text-[#11151B] dark:text-[#F4F6F8] font-semibold text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <ListPlus size={18} />
                  Add to Queue
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search & Sort Toolbar */}
        <div className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#74808E] pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter folders or tracks"
              aria-label="Filter folders or tracks"
              className="w-full min-h-[46px] pl-11 pr-10 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/8 dark:border-white/8 text-sm text-[#11151B] dark:text-[#F4F6F8] placeholder:text-[#74808E] focus:outline-none focus:border-[var(--rd-accent)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear filter"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#74808E] hover:text-[#11151B] dark:hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {directTracks.length > 1 && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] self-start">
              {(
                [
                  { id: 'track', label: 'Track #' },
                  { id: 'title', label: 'Title' },
                  { id: 'artist', label: 'Artist' },
                  { id: 'duration', label: 'Length' },
                ] as { id: SortOption; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    sortBy === opt.id
                      ? 'bg-white dark:bg-[#1E232B] text-[#11151B] dark:text-[#F4F6F8] shadow-sm'
                      : 'text-[#5C6673] dark:text-[#8E98A6] hover:text-[#11151B] dark:hover:text-[#F4F6F8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Subfolders Grid */}
        {subfolders.length > 0 && (
          <section className="mb-8">
            <h2 className="text-sm font-semibold text-[#5C6673] dark:text-[#8E98A6] mb-3">
              Folders
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {subfolders.map((folder) => {
                const nestedTracks = getTracksInFolderRecursive(
                  folder.path,
                  folders,
                  trackMap
                );
                const nestedDur = nestedTracks.reduce((sum, t) => sum + (t.duration || 0), 0);
                return (
                  <div
                    key={folder.path}
                    className="group rounded-2xl bg-white dark:bg-[#14171D] border border-black/8 dark:border-white/8 hover:border-black/18 dark:hover:border-white/18 p-4 flex flex-col gap-4 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        onNavigateFolder(folder.path);
                      }}
                      className="flex items-center gap-4 text-left min-w-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-[var(--rd-accent)]"
                    >
                      {folder.subfolders.length > 0 ? (
                        <FolderWaveformIcon
                          label={folder.name}
                          className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl shrink-0"
                        />
                      ) : (
                        <AlbumArtwork
                          src={folder.coverUrl}
                          alt={folder.name}
                          cropFrame={folder.cropCover}
                          iconSize={26}
                          className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-base font-semibold text-[#11151B] dark:text-[#F4F6F8] truncate group-hover:text-[var(--rd-accent-ink-light)] dark:group-hover:text-[var(--rd-accent-ink-dark)] transition-colors">
                          {folder.name}
                        </div>
                        <div className="mt-1 text-xs sm:text-sm text-[#5C6673] dark:text-[#8E98A6] flex flex-wrap items-center gap-1.5">
                          {folder.subfolders.length > 0 && (
                            <>
                              <span className="tabular-nums">
                                {folder.subfolders.length} subfolders
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span className="tabular-nums">
                            {nestedTracks.length}{' '}
                            {nestedTracks.length === 1 ? 'track' : 'tracks'}
                          </span>
                          {nestedDur > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-xs tabular-nums">
                                {formatTotalDuration(nestedDur)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <ChevronRight
                        size={20}
                        className="text-[#7E8997] shrink-0"
                        aria-hidden="true"
                      />
                    </button>

                    <div className="flex items-center gap-2 pt-1 border-t border-black/6 dark:border-white/6">
                      <button
                        type="button"
                        onClick={() => onPlayFolder(nestedTracks, folder.name, 0)}
                        className="flex-1 min-h-[44px] px-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.06] hover:bg-[var(--rd-accent)] text-[#11151B] dark:text-[#F4F6F8] hover:text-[var(--rd-accent-text)] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <Play size={15} fill="currentColor" />
                        Play
                      </button>
                      <button
                        type="button"
                        onClick={() => onEnqueueTracks(nestedTracks, folder.name)}
                        className="flex-1 min-h-[44px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.04] hover:bg-black/10 dark:hover:bg-white/12 text-[#3A434E] dark:text-[#CBD3DC] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <ListPlus size={16} />
                        Queue
                      </button>
                      {folder.subfolders.length === 0 && (
                        <button
                          type="button"
                          onClick={() => onChangeFolderArt(folder.path, folder.name)}
                          title={`Change cover art for ${folder.name}`}
                          aria-label={`Change cover art for ${folder.name}`}
                          className="min-w-[44px] min-h-[44px] rounded-xl bg-black/[0.04] dark:bg-white/[0.04] hover:bg-black/10 dark:hover:bg-white/12 text-[#3A434E] dark:text-[#CBD3DC] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                        >
                          <ImageIcon size={17} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Tracks List */}
        {directTracks.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-[#5C6673] dark:text-[#8E98A6] mb-3">
              Tracks
            </h2>
            <div className="rounded-2xl bg-white dark:bg-[#14171D] border border-black/8 dark:border-white/8 divide-y divide-black/6 dark:divide-white/6 overflow-hidden">
              {directTracks.map((track, idx) => {
                const isActive = track.id === currentTrackId;
                return (
                  <div
                    key={track.id}
                    className={`min-h-[68px] px-3 sm:px-4 py-2.5 flex items-center gap-3 sm:gap-4 transition-colors ${
                      isActive
                        ? 'bg-[var(--rd-accent-soft)]'
                        : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayFolder(directTracks, activeNode.name, idx)}
                      className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0 text-left cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-[var(--rd-accent)]"
                    >
                      <span className="hidden sm:flex w-7 justify-center text-xs font-mono tabular-nums text-[#74808E] dark:text-[#7E8997] shrink-0">
                        {isActive && isPlaying ? (
                          <Play size={14} fill="var(--rd-accent)" className="text-[var(--rd-accent)]" />
                        ) : (
                          track.trackNumber ?? idx + 1
                        )}
                      </span>
                      <AlbumArtwork
                        src={track.artworkUrl}
                        alt={track.album}
                        cropFrame={track.cropArtwork}
                        iconSize={18}
                        className="w-12 h-12 rounded-lg shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-sm sm:text-base font-semibold truncate ${
                            isActive
                              ? 'text-[var(--rd-accent-ink-light)] dark:text-[var(--rd-accent-ink-dark)]'
                              : 'text-[#11151B] dark:text-[#F4F6F8]'
                          }`}
                        >
                          {track.title}
                        </div>
                        <div className="text-xs sm:text-sm text-[#5C6673] dark:text-[#8E98A6] truncate">
                          {track.artist}
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          {track.album}
                          <span className="hidden md:inline mx-1.5" aria-hidden="true">·</span>
                          <span className="hidden md:inline font-mono text-xs">
                            {track.format}
                          </span>
                        </div>
                      </div>
                      <span className="text-xs sm:text-sm font-mono tabular-nums text-[#6B7583] dark:text-[#8E98A6] shrink-0 pr-1">
                        {track.duration > 0 ? formatTime(track.duration) : '--:--'}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onPlayNext(track)}
                        title="Play next"
                        aria-label={`Play ${track.title} next`}
                        className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#5C6673] dark:text-[#96A0AC] hover:bg-black/6 dark:hover:bg-white/10 hover:text-[#11151B] dark:hover:text-white cursor-pointer transition-colors"
                      >
                        <ListEnd size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEnqueueTracks([track])}
                        title="Add to queue"
                        aria-label={`Add ${track.title} to queue`}
                        className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#5C6673] dark:text-[#96A0AC] hover:bg-black/6 dark:hover:bg-white/10 hover:text-[#11151B] dark:hover:text-white cursor-pointer transition-colors"
                      >
                        <Plus size={20} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {subfolders.length === 0 && directTracks.length === 0 && (
          <div className="py-16 text-center text-[#5C6673] dark:text-[#8E98A6]">
            No folders or tracks match "{searchQuery}".
          </div>
        )}
      </div>
    </div>
  );
}
