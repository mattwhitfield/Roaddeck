import { FolderNode, TrackItem } from '../types/audio';
import { getExtension, naturalCompare } from '../utils/format';
import { parseAudioMetadata } from './id3Parser';
import { buildFolderTree } from './sampleLibrary';

const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'flac',
  'wav',
  'm4a',
  'aac',
  'ogg',
  'opus',
  'webm',
  'aiff',
]);

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);

const COVER_NAME_PRIORITY = [
  'cover',
  'folder',
  'album',
  'front',
  'artwork',
  'albumart',
  'albumartsmall',
];

function scoreCoverName(fileName: string): number {
  const lower = fileName.toLowerCase();
  const base = lower.slice(0, lower.lastIndexOf('.') >= 0 ? lower.lastIndexOf('.') : lower.length);
  const idx = COVER_NAME_PRIORITY.indexOf(base);
  if (idx >= 0) return idx;
  if (COVER_NAME_PRIORITY.some((k) => base.includes(k))) return 20;
  return 100;
}

export interface ScanProgress {
  scanned: number;
  total: number;
  currentFile: string;
}

interface RawFileEntry {
  file: File;
  relativePath: string;
  folderPath: string;
  fileHandle?: FileSystemFileHandle;
}

async function processEntries(
  audioEntries: RawFileEntry[],
  imageEntries: RawFileEntry[],
  rootName: string,
  onProgress?: (progress: ScanProgress) => void
): Promise<{
  tracks: TrackItem[];
  folders: Record<string, FolderNode>;
  createdObjectUrls: string[];
}> {
  const createdObjectUrls: string[] = [];

  // Map folder path -> best cover image URL
  const folderCovers = new Map<string, string>();
  const imagesByFolder = new Map<string, RawFileEntry[]>();

  for (const img of imageEntries) {
    const list = imagesByFolder.get(img.folderPath) || [];
    list.push(img);
    imagesByFolder.set(img.folderPath, list);
  }

  for (const [folderPath, imgs] of imagesByFolder.entries()) {
    imgs.sort((a, b) => scoreCoverName(a.file.name) - scoreCoverName(b.file.name));
    const url = URL.createObjectURL(imgs[0].file);
    createdObjectUrls.push(url);
    folderCovers.set(folderPath, url);
  }

  const tracks: TrackItem[] = [];
  const total = audioEntries.length;

  for (let i = 0; i < total; i++) {
    const entry = audioEntries[i];
    if (onProgress) {
      onProgress({
        scanned: i + 1,
        total,
        currentFile: entry.file.name,
      });
    }

    const meta = await parseAudioMetadata(entry.file, entry.folderPath);

    let artworkUrl: string | undefined;
    let artworkSource: TrackItem['artworkSource'];

    if (meta.artworkBlob) {
      artworkUrl = URL.createObjectURL(meta.artworkBlob);
      createdObjectUrls.push(artworkUrl);
      artworkSource = 'embedded';
    } else if (folderCovers.has(entry.folderPath)) {
      artworkUrl = folderCovers.get(entry.folderPath);
      artworkSource = 'folder';
    } else {
      // Check immediate parent folder for shared cover art
      const parts = entry.folderPath.split('/').filter(Boolean);
      if (parts.length > 0) {
        const parentPath = parts.slice(0, -1).join('/');
        if (folderCovers.has(parentPath)) {
          artworkUrl = folderCovers.get(parentPath);
          artworkSource = 'folder';
        }
      }
    }

    const ext = getExtension(entry.file.name).toUpperCase() || 'AUDIO';
    tracks.push({
      id: `local:${entry.relativePath}`,
      title: meta.title,
      artist: meta.artist,
      album: meta.album,
      trackNumber: meta.trackNumber,
      year: meta.year,
      duration: 0, // populated accurately when loaded by <audio>
      format: ext,
      fileSize: entry.file.size,
      path: entry.relativePath,
      folderPath: entry.folderPath,
      fileName: entry.file.name,
      artworkUrl,
      artworkSource,
      file: entry.file,
      fileHandle: entry.fileHandle,
      source: 'local',
    });
  }

  tracks.sort((a, b) => {
    const cmpFolder = naturalCompare(a.folderPath, b.folderPath);
    if (cmpFolder !== 0) return cmpFolder;
    if (a.trackNumber != null && b.trackNumber != null && a.trackNumber !== b.trackNumber) {
      return a.trackNumber - b.trackNumber;
    }
    return naturalCompare(a.fileName, b.fileName);
  });

  const folders = buildFolderTree(tracks);
  // Apply discovered folder covers even on folders with tracks that had different/no embedded art
  for (const [folderPath, coverUrl] of folderCovers.entries()) {
    if (folders[folderPath] && !folders[folderPath].coverUrl) {
      folders[folderPath].coverUrl = coverUrl;
    }
  }
  if (folders['']) {
    folders[''].name = rootName || 'Internal Storage';
  }

  return { tracks, folders, createdObjectUrls };
}

export async function scanDirectoryHandle(
  rootHandle: FileSystemDirectoryHandle,
  onProgress?: (progress: ScanProgress) => void
): Promise<{
  tracks: TrackItem[];
  folders: Record<string, FolderNode>;
  rootFolderName: string;
  createdObjectUrls: string[];
}> {
  const audioEntries: RawFileEntry[] = [];
  const imageEntries: RawFileEntry[] = [];

  const walk = async (dirHandle: FileSystemDirectoryHandle, currentPath: string) => {
    for await (const entry of dirHandle.values()) {
      if (entry.name.startsWith('.')) continue;
      if (entry.kind === 'directory') {
        const subPath = currentPath ? `${currentPath}/${entry.name}` : entry.name;
        await walk(entry as FileSystemDirectoryHandle, subPath);
      } else if (entry.kind === 'file') {
        const ext = getExtension(entry.name);
        if (!AUDIO_EXTENSIONS.has(ext) && !IMAGE_EXTENSIONS.has(ext)) continue;
        try {
          const fileHandle = entry as FileSystemFileHandle;
          const file = await fileHandle.getFile();
          const relativePath = currentPath ? `${currentPath}/${entry.name}` : entry.name;
          const item: RawFileEntry = {
            file,
            relativePath,
            folderPath: currentPath,
            fileHandle,
          };
          if (AUDIO_EXTENSIONS.has(ext)) {
            audioEntries.push(item);
          } else {
            imageEntries.push(item);
          }
        } catch {
          // Skip unreadable files
        }
      }
    }
  };

  await walk(rootHandle, '');

  const result = await processEntries(audioEntries, imageEntries, rootHandle.name, onProgress);
  return {
    ...result,
    rootFolderName: rootHandle.name || 'Internal Storage',
  };
}

export async function scanFileList(
  fileList: FileList,
  onProgress?: (progress: ScanProgress) => void
): Promise<{
  tracks: TrackItem[];
  folders: Record<string, FolderNode>;
  rootFolderName: string;
  createdObjectUrls: string[];
}> {
  const audioEntries: RawFileEntry[] = [];
  const imageEntries: RawFileEntry[] = [];
  let detectedRoot = 'Internal Storage';

  for (let i = 0; i < fileList.length; i++) {
    const file = fileList[i];
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const parts = rel.split('/').filter(Boolean);
    if (parts.length > 1 && i === 0) {
      detectedRoot = parts[0];
    }
    const trimmedParts = parts.length > 1 ? parts.slice(1) : parts;
    const fileName = trimmedParts[trimmedParts.length - 1] || file.name;
    if (fileName.startsWith('.')) continue;

    const folderPath = trimmedParts.slice(0, -1).join('/');
    const relativePath = trimmedParts.join('/');
    const ext = getExtension(fileName);

    const item: RawFileEntry = {
      file,
      relativePath,
      folderPath,
    };

    if (AUDIO_EXTENSIONS.has(ext)) {
      audioEntries.push(item);
    } else if (IMAGE_EXTENSIONS.has(ext)) {
      imageEntries.push(item);
    }
  }

  const result = await processEntries(audioEntries, imageEntries, detectedRoot, onProgress);
  return {
    ...result,
    rootFolderName: detectedRoot,
  };
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}
