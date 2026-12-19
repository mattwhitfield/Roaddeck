import { stripExtension } from '../utils/format';

export interface ParsedAudioMeta {
  title: string;
  artist: string;
  album: string;
  trackNumber?: number;
  year?: string;
  artworkBlob?: Blob;
}

function readSynchsafeInt(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function decodeText(bytes: Uint8Array, encoding: number): string {
  try {
    if (encoding === 0) {
      return new TextDecoder('iso-8859-1').decode(bytes).replace(/\0/g, '').trim();
    }
    if (encoding === 1) {
      return new TextDecoder('utf-16').decode(bytes).replace(/\0/g, '').trim();
    }
    if (encoding === 2) {
      return new TextDecoder('utf-16be').decode(bytes).replace(/\0/g, '').trim();
    }
    return new TextDecoder('utf-8').decode(bytes).replace(/\0/g, '').trim();
  } catch {
    return new TextDecoder('utf-8').decode(bytes).replace(/\0/g, '').trim();
  }
}

function findTerminator(bytes: Uint8Array, start: number, isDoubleByte: boolean): number {
  if (isDoubleByte) {
    for (let i = start; i + 1 < bytes.length; i += 2) {
      if (bytes[i] === 0 && bytes[i + 1] === 0) return i;
    }
    return bytes.length;
  }
  for (let i = start; i < bytes.length; i++) {
    if (bytes[i] === 0) return i;
  }
  return bytes.length;
}

function parseId3v2(buffer: ArrayBuffer): Partial<ParsedAudioMeta> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const result: Partial<ParsedAudioMeta> = {};

  if (buffer.byteLength < 10) return result;
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return result; // "ID3"

  const version = bytes[3]; // 2, 3, or 4
  const flags = bytes[5];
  const tagSize = readSynchsafeInt(view, 6);
  let offset = 10;

  // Skip extended header if present (ID3v2.3 / v2.4)
  if ((flags & 0x40) !== 0 && version >= 3 && offset + 4 <= buffer.byteLength) {
    const extSize =
      version === 4 ? readSynchsafeInt(view, offset) : view.getUint32(offset, false);
    offset += version === 4 ? extSize : extSize + 4;
  }

  const end = Math.min(10 + tagSize, buffer.byteLength);

  while (offset + (version === 2 ? 6 : 10) <= end) {
    if (bytes[offset] === 0) break;

    let frameId = '';
    let frameSize = 0;
    let headerLen = 10;

    if (version === 2) {
      headerLen = 6;
      frameId = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2]);
      frameSize = (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
    } else {
      frameId = String.fromCharCode(
        bytes[offset],
        bytes[offset + 1],
        bytes[offset + 2],
        bytes[offset + 3]
      );
      frameSize =
        version === 4
          ? readSynchsafeInt(view, offset + 4)
          : view.getUint32(offset + 4, false);
    }

    if (frameSize <= 0 || offset + headerLen + frameSize > buffer.byteLength) {
      break;
    }

    const payload = bytes.subarray(offset + headerLen, offset + headerLen + frameSize);

    if (frameId === 'TIT2' || frameId === 'TT2') {
      result.title = decodeText(payload.subarray(1), payload[0]);
    } else if (frameId === 'TPE1' || frameId === 'TP1') {
      result.artist = decodeText(payload.subarray(1), payload[0]);
    } else if (frameId === 'TALB' || frameId === 'TAL') {
      result.album = decodeText(payload.subarray(1), payload[0]);
    } else if (frameId === 'TRCK' || frameId === 'TRK') {
      const raw = decodeText(payload.subarray(1), payload[0]);
      const parsed = parseInt(raw.split('/')[0], 10);
      if (!Number.isNaN(parsed) && parsed > 0) result.trackNumber = parsed;
    } else if (frameId === 'TYER' || frameId === 'TDRC' || frameId === 'TYE') {
      const raw = decodeText(payload.subarray(1), payload[0]);
      if (raw) result.year = raw.slice(0, 4);
    } else if ((frameId === 'APIC' || frameId === 'PIC') && !result.artworkBlob) {
      try {
        const encoding = payload[0];
        let cursor = 1;
        let mime = 'image/jpeg';

        if (frameId === 'PIC') {
          const imgFormat = String.fromCharCode(
            payload[cursor],
            payload[cursor + 1],
            payload[cursor + 2]
          ).toLowerCase();
          mime = imgFormat === 'png' ? 'image/png' : 'image/jpeg';
          cursor += 3;
        } else {
          const mimeEnd = findTerminator(payload, cursor, false);
          mime = decodeText(payload.subarray(cursor, mimeEnd), 0) || 'image/jpeg';
          cursor = mimeEnd + 1;
        }

        // Skip picture type byte
        cursor += 1;
        const isDouble = encoding === 1 || encoding === 2;
        const descEnd = findTerminator(payload, cursor, isDouble);
        cursor = descEnd + (isDouble ? 2 : 1);

        if (cursor < payload.length) {
          const imgBytes = payload.subarray(cursor);
          if (imgBytes.byteLength > 64) {
            const safeMime = mime.includes('/') ? mime : `image/${mime}`;
            const copy = new Uint8Array(imgBytes.byteLength);
            copy.set(imgBytes);
            result.artworkBlob = new Blob([copy.buffer], { type: safeMime });
          }
        }
      } catch {
        // Ignore malformed APIC frames gracefully
      }
    }

    offset += headerLen + frameSize;
  }

  return result;
}

function parseMp4Artwork(buffer: ArrayBuffer): Partial<ParsedAudioMeta> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const result: Partial<ParsedAudioMeta> = {};

  const findAtom = (target: string, start: number, end: number): [number, number] | null => {
    let offset = start;
    while (offset + 8 <= end) {
      let size = view.getUint32(offset, false);
      const name = String.fromCharCode(
        bytes[offset + 4],
        bytes[offset + 5],
        bytes[offset + 6],
        bytes[offset + 7]
      );
      if (size === 0) size = end - offset;
      if (size < 8 || offset + size > end) break;
      if (name === target) return [offset + 8, offset + size];
      offset += size;
    }
    return null;
  };

  const moov = findAtom('moov', 0, bytes.length);
  if (!moov) return result;
  const udta = findAtom('udta', moov[0], moov[1]);
  if (!udta) return result;
  const meta = findAtom('meta', udta[0], udta[1]);
  if (!meta) return result;
  // meta atom starts with 4-byte version/flags
  const ilst = findAtom('ilst', meta[0] + 4, meta[1]);
  if (!ilst) return result;

  const readIlstText = (atomRange: [number, number] | null): string | undefined => {
    if (!atomRange) return undefined;
    const dataAtom = findAtom('data', atomRange[0], atomRange[1]);
    if (!dataAtom || dataAtom[0] + 8 >= dataAtom[1]) return undefined;
    return new TextDecoder('utf-8')
      .decode(bytes.subarray(dataAtom[0] + 8, dataAtom[1]))
      .trim();
  };

  const nameRange = findAtom('\xa9nam', ilst[0], ilst[1]);
  const artRange = findAtom('\xa9ART', ilst[0], ilst[1]);
  const albRange = findAtom('\xa9alb', ilst[0], ilst[1]);
  const covrRange = findAtom('covr', ilst[0], ilst[1]);

  const title = readIlstText(nameRange);
  const artist = readIlstText(artRange);
  const album = readIlstText(albRange);
  if (title) result.title = title;
  if (artist) result.artist = artist;
  if (album) result.album = album;

  if (covrRange) {
    const dataAtom = findAtom('data', covrRange[0], covrRange[1]);
    if (dataAtom && dataAtom[0] + 8 < dataAtom[1]) {
      const typeFlag = view.getUint32(dataAtom[0], false);
      const mime = typeFlag === 14 ? 'image/png' : 'image/jpeg';
      const imgSlice = bytes.subarray(dataAtom[0] + 8, dataAtom[1]);
      if (imgSlice.byteLength > 64) {
        const copy = new Uint8Array(imgSlice.byteLength);
        copy.set(imgSlice);
        result.artworkBlob = new Blob([copy.buffer], { type: mime });
      }
    }
  }

  return result;
}

export function inferFromFilename(fileName: string, folderPath: string): ParsedAudioMeta {
  const clean = stripExtension(fileName).replace(/_/g, ' ').trim();
  const segments = folderPath.split('/').filter(Boolean);
  const fallbackAlbum = segments.length > 0 ? segments[segments.length - 1] : 'Internal Storage';
  const fallbackArtist = segments.length > 1 ? segments[segments.length - 2] : 'Local Library';

  let trackNumber: number | undefined;
  let remainder = clean;

  const trackMatch = clean.match(/^(\d{1,3})[\s._-]+(.+)$/);
  if (trackMatch) {
    trackNumber = parseInt(trackMatch[1], 10);
    remainder = trackMatch[2].trim();
  }

  const dashParts = remainder.split(/\s+-\s+/);
  if (dashParts.length >= 2) {
    return {
      trackNumber,
      artist: dashParts[0].trim() || fallbackArtist,
      title: dashParts.slice(1).join(' - ').trim() || remainder,
      album: fallbackAlbum,
    };
  }

  return {
    trackNumber,
    title: remainder || clean,
    artist: fallbackArtist,
    album: fallbackAlbum,
  };
}

export async function parseAudioMetadata(file: File, folderPath: string): Promise<ParsedAudioMeta> {
  const fallback = inferFromFilename(file.name, folderPath);

  try {
    // Read first 4 MB to capture large embedded album covers cleanly without loading huge FLAC files
    const headerSlice = file.slice(0, Math.min(file.size, 4 * 1024 * 1024));
    const buffer = await headerSlice.arrayBuffer();
    const head = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 12));

    let parsed: Partial<ParsedAudioMeta> = {};

    if (head.length >= 3 && head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) {
      parsed = parseId3v2(buffer);
    } else if (
      head.length >= 8 &&
      head[4] === 0x66 &&
      head[5] === 0x74 &&
      head[6] === 0x79 &&
      head[7] === 0x70
    ) {
      parsed = parseMp4Artwork(buffer);
    }

    return {
      title: parsed.title || fallback.title,
      artist: parsed.artist || fallback.artist,
      album: parsed.album || fallback.album,
      trackNumber: parsed.trackNumber ?? fallback.trackNumber,
      year: parsed.year,
      artworkBlob: parsed.artworkBlob,
    };
  } catch {
    return fallback;
  }
}
