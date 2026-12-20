import { FolderNode, SampleSynthConfig, TrackItem } from '../types/audio';
import { naturalCompare } from '../utils/format';
import { getDeterministicCoverForFolder } from '../utils/coverArtPack';

const ART_NIGHT_HIGHWAY = '/src/assets/images/album_night_highway_1797704527033.jpg';
const ART_ALPINE_MORNING = '/src/assets/images/album_alpine_morning_1797704529794.jpg';
const ART_HARBOR_DRIFT = '/src/assets/images/album_harbor_drift_1797704529770.jpg';
const ART_DESERT_STATIC = '/src/assets/images/album_desert_static_1797704528751.jpg';
const ART_VINYL_STUDIO = '/src/assets/images/album_vinyl_studio_1797704530149.jpg';

const blobUrlCache = new Map<string, string>();

/**
 * Generates a warm, musical 16-bit stereo WAV blob locally so built-in sample
 * folders play through the native HTML5 <audio> element with full scrubbing
 * and exact resume-position fidelity.
 */
export function getSampleAudioUrl(trackId: string, config: SampleSynthConfig): string {
  const existing = blobUrlCache.get(trackId);
  if (existing) return existing;

  const sampleRate = 22050;
  const numChannels = 2;
  const duration = Math.max(20, config.durationSec);
  const totalSamples = Math.floor(sampleRate * duration);
  const dataBytes = totalSamples * numChannels * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // WAV Header
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // linear PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  const beatDur = 60 / config.bpm;
  const barDur = beatDur * 4;
  const twoPi = Math.PI * 2;

  const chords = config.chords;
  const rootFactor = config.baseFreq;

  // Deterministic lightweight pseudo-noise for subtle vinyl/hi-hat texture
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 1073741823.5 - 1;
  };

  const midiToFreq = (semitones: number) => rootFactor * Math.pow(2, semitones / 12);

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const barIdx = Math.floor(t / barDur) % chords.length;
    const barPos = t % barDur;
    const beatPos = t % beatDur;
    const eighthPos = t % (beatDur / 2);

    const chord = chords[barIdx];
    const nextChord = chords[(barIdx + 1) % chords.length];

    // Smooth fade-in and fade-out at track ends
    let masterEnv = 1;
    if (t < 1.2) masterEnv = t / 1.2;
    else if (t > duration - 2.4) masterEnv = Math.max(0, (duration - t) / 2.4);

    // Warm electric piano / pad chord
    const padAttack = Math.min(1, barPos / 0.25);
    const padRelease = Math.min(1, Math.max(0, (barDur - barPos) / 0.35));
    const padEnv = padAttack * (0.65 + 0.35 * padRelease);
    const tremolo = 0.88 + 0.12 * Math.sin(twoPi * 0.45 * t);

    let padL = 0;
    let padR = 0;
    for (let c = 0; c < chord.length; c++) {
      const freq = midiToFreq(chord[c]);
      const detune = (c % 2 === 0 ? 0.0018 : -0.0018);
      const tone =
        Math.sin(twoPi * freq * t) * 0.72 +
        Math.sin(twoPi * freq * 2 * t) * 0.16;
      const toneR =
        Math.sin(twoPi * freq * (1 + detune) * t) * 0.72 +
        Math.sin(twoPi * freq * 2 * (1 - detune) * t) * 0.16;
      padL += tone;
      padR += toneR;
    }
    const padGain = config.mood === 'ambient' ? 0.13 : 0.095;
    padL = (padL / chord.length) * padEnv * tremolo * padGain;
    padR = (padR / chord.length) * padEnv * tremolo * padGain;

    // Gentle deep bassline following chord root
    const bassFreq = midiToFreq(chord[0] - 12);
    const bassEnv = Math.exp(-beatPos * (config.mood === 'driving' ? 2.8 : 1.6));
    const bass =
      (Math.sin(twoPi * bassFreq * t) + 0.22 * Math.sin(twoPi * bassFreq * 2 * t)) *
      bassEnv *
      (config.mood === 'ambient' ? 0.14 : 0.22);

    // Subtle arpeggio / electric keys pluck
    const step = Math.floor(t / (beatDur / 2)) % chord.length;
    const arpNote = step === chord.length - 1 ? nextChord[0] + 12 : chord[step] + 12;
    const arpFreq = midiToFreq(arpNote);
    const arpEnv = Math.exp(-eighthPos * (config.mood === 'driving' ? 6.5 : 4.2));
    const arp =
      (Math.sin(twoPi * arpFreq * t) + 0.25 * Math.sin(twoPi * arpFreq * 3 * t) * Math.exp(-eighthPos * 12)) *
      arpEnv *
      (config.mood === 'bright' ? 0.11 : config.mood === 'ambient' ? 0.055 : 0.085);

    // Very gentle pulse percussion for driving/warm/vinyl moods
    let perc = 0;
    if (config.mood !== 'ambient') {
      const kickEnv = Math.exp(-beatPos * 18);
      const kickFreq = 52 + 88 * Math.exp(-beatPos * 35);
      const kick = Math.sin(twoPi * kickFreq * beatPos) * kickEnv * (config.mood === 'driving' ? 0.2 : 0.12);
      const hatPhase = (t + beatDur / 2) % beatDur;
      const hatEnv = Math.exp(-hatPhase * 65);
      const hat = nextRand() * hatEnv * (config.mood === 'driving' ? 0.032 : 0.016);
      perc = kick + hat;
    }

    // Soft vinyl warmth on vinyl mood
    const vinyl = config.mood === 'vinyl' ? nextRand() * 0.004 : 0;

    // Gentle stereo panning on arp
    const pan = 0.5 + 0.3 * Math.sin(twoPi * 0.2 * t);
    let sampleL = (padL + bass + arp * (1 - pan) * 1.4 + perc + vinyl) * masterEnv;
    let sampleR = (padR + bass + arp * pan * 1.4 + perc + vinyl) * masterEnv;

    // Soft clip limiter
    sampleL = Math.max(-0.92, Math.min(0.92, Math.tanh(sampleL * 1.35)));
    sampleR = Math.max(-0.92, Math.min(0.92, Math.tanh(sampleR * 1.35)));

    view.setInt16(offset, Math.round(sampleL * 32767), true);
    view.setInt16(offset + 2, Math.round(sampleR * 32767), true);
    offset += 4;
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  blobUrlCache.set(trackId, url);
  return url;
}

export function buildSampleLibrary(): {
  tracks: TrackItem[];
  folders: Record<string, FolderNode>;
  rootFolderName: string;
} {
  const tracks: TrackItem[] = [
    // Music / Night Highway
    {
      id: 'sample-nh-01',
      title: 'Pacific Overpass',
      artist: 'Kieran Hale',
      album: 'Night Highway',
      trackNumber: 1,
      year: '2025',
      duration: 64,
      format: 'FLAC',
      fileSize: 28400000,
      path: 'Music/Night Highway/01 Pacific Overpass.flac',
      folderPath: 'Music/Night Highway',
      fileName: '01 Pacific Overpass.flac',
      artworkUrl: ART_NIGHT_HIGHWAY,
      artworkSource: 'folder',
      accentColor: '#3B6482',
      source: 'sample',
      synth: {
        bpm: 92,
        baseFreq: 196.0, // G3
        chords: [
          [0, 3, 7, 10],
          [-4, 0, 3, 7],
          [-7, -4, 0, 3],
          [-2, 2, 5, 10],
        ],
        mood: 'driving',
        durationSec: 64,
      },
    },
    {
      id: 'sample-nh-02',
      title: 'Wet Asphalt',
      artist: 'Kieran Hale',
      album: 'Night Highway',
      trackNumber: 2,
      year: '2025',
      duration: 58,
      format: 'FLAC',
      fileSize: 25100000,
      path: 'Music/Night Highway/02 Wet Asphalt.flac',
      folderPath: 'Music/Night Highway',
      fileName: '02 Wet Asphalt.flac',
      artworkUrl: ART_NIGHT_HIGHWAY,
      artworkSource: 'folder',
      accentColor: '#3B6482',
      source: 'sample',
      synth: {
        bpm: 84,
        baseFreq: 174.61, // F3
        chords: [
          [0, 4, 7, 11],
          [-3, 0, 4, 7],
          [-5, -2, 2, 5],
          [-7, -3, 0, 4],
        ],
        mood: 'warm',
        durationSec: 58,
      },
    },
    {
      id: 'sample-nh-03',
      title: 'Sodium Lamp Glow',
      artist: 'Kieran Hale',
      album: 'Night Highway',
      trackNumber: 3,
      year: '2025',
      duration: 72,
      format: 'FLAC',
      fileSize: 31200000,
      path: 'Music/Night Highway/03 Sodium Lamp Glow.flac',
      folderPath: 'Music/Night Highway',
      fileName: '03 Sodium Lamp Glow.flac',
      artworkUrl: ART_NIGHT_HIGHWAY,
      artworkSource: 'folder',
      accentColor: '#D9822B',
      source: 'sample',
      synth: {
        bpm: 78,
        baseFreq: 164.81, // E3
        chords: [
          [0, 3, 7, 10],
          [5, 8, 12, 15],
          [-2, 2, 5, 10],
          [0, 3, 7, 14],
        ],
        mood: 'driving',
        durationSec: 72,
      },
    },

    // Music / Alpine Morning
    {
      id: 'sample-am-01',
      title: 'First Light Ridge',
      artist: 'Sora Lind',
      album: 'Alpine Morning',
      trackNumber: 1,
      year: '2026',
      duration: 60,
      format: 'MP3',
      fileSize: 6400000,
      path: 'Music/Alpine Morning/01 First Light Ridge.mp3',
      folderPath: 'Music/Alpine Morning',
      fileName: '01 First Light Ridge.mp3',
      artworkUrl: ART_ALPINE_MORNING,
      cropArtwork: true,
      artworkSource: 'embedded',
      accentColor: '#C99B6D',
      source: 'sample',
      synth: {
        bpm: 88,
        baseFreq: 261.63, // C4
        chords: [
          [0, 4, 7, 11],
          [-5, -1, 2, 7],
          [-3, 0, 4, 7],
          [-7, -3, 0, 4],
        ],
        mood: 'bright',
        durationSec: 60,
      },
    },
    {
      id: 'sample-am-02',
      title: 'Pine Valley Fog',
      artist: 'Sora Lind',
      album: 'Alpine Morning',
      trackNumber: 2,
      year: '2026',
      duration: 66,
      format: 'MP3',
      fileSize: 7100000,
      path: 'Music/Alpine Morning/02 Pine Valley Fog.mp3',
      folderPath: 'Music/Alpine Morning',
      fileName: '02 Pine Valley Fog.mp3',
      artworkUrl: ART_ALPINE_MORNING,
      cropArtwork: true,
      artworkSource: 'embedded',
      accentColor: '#5B7C73',
      source: 'sample',
      synth: {
        bpm: 70,
        baseFreq: 220.0, // A3
        chords: [
          [0, 3, 7, 10],
          [3, 7, 10, 14],
          [-4, 0, 3, 7],
          [-2, 2, 5, 9],
        ],
        mood: 'ambient',
        durationSec: 66,
      },
    },
    {
      id: 'sample-am-03',
      title: 'Switchback Trail',
      artist: 'Sora Lind',
      album: 'Alpine Morning',
      trackNumber: 3,
      year: '2026',
      duration: 54,
      format: 'MP3',
      fileSize: 5800000,
      path: 'Music/Alpine Morning/03 Switchback Trail.mp3',
      folderPath: 'Music/Alpine Morning',
      fileName: '03 Switchback Trail.mp3',
      artworkUrl: ART_ALPINE_MORNING,
      cropArtwork: true,
      artworkSource: 'embedded',
      accentColor: '#7A8E9C',
      source: 'sample',
      synth: {
        bpm: 96,
        baseFreq: 246.94, // B3
        chords: [
          [0, 4, 7, 11],
          [5, 9, 12, 16],
          [2, 5, 9, 12],
          [-5, -1, 2, 7],
        ],
        mood: 'bright',
        durationSec: 54,
      },
    },

    // Music / Harbor Drift
    {
      id: 'sample-hd-01',
      title: 'Timber Pier at Dusk',
      artist: 'Maren Solberg',
      album: 'Harbor Drift',
      trackNumber: 1,
      year: '2024',
      duration: 68,
      format: 'FLAC',
      fileSize: 29500000,
      path: 'Music/Harbor Drift/01 Timber Pier at Dusk.flac',
      folderPath: 'Music/Harbor Drift',
      fileName: '01 Timber Pier at Dusk.flac',
      artworkUrl: ART_HARBOR_DRIFT,
      artworkSource: 'folder',
      accentColor: '#566A87',
      source: 'sample',
      synth: {
        bpm: 66,
        baseFreq: 185.0, // F#3
        chords: [
          [0, 3, 7, 10],
          [-5, -2, 2, 5],
          [-7, -4, 0, 3],
          [-2, 2, 5, 9],
        ],
        mood: 'ambient',
        durationSec: 68,
      },
    },
    {
      id: 'sample-hd-02',
      title: 'Beacon Reflection',
      artist: 'Maren Solberg',
      album: 'Harbor Drift',
      trackNumber: 2,
      year: '2024',
      duration: 62,
      format: 'FLAC',
      fileSize: 26800000,
      path: 'Music/Harbor Drift/02 Beacon Reflection.flac',
      folderPath: 'Music/Harbor Drift',
      fileName: '02 Beacon Reflection.flac',
      artworkUrl: ART_HARBOR_DRIFT,
      artworkSource: 'folder',
      accentColor: '#C57B40',
      source: 'sample',
      synth: {
        bpm: 74,
        baseFreq: 207.65, // G#3
        chords: [
          [0, 4, 7, 11],
          [-4, 0, 4, 7],
          [-7, -3, 0, 4],
          [-2, 2, 5, 10],
        ],
        mood: 'warm',
        durationSec: 62,
      },
    },

    // Music / Desert Static
    {
      id: 'sample-ds-01',
      title: 'Red Mesa Horizon',
      artist: 'Calder & Co',
      album: 'Desert Static',
      trackNumber: 1,
      year: '2025',
      duration: 70,
      format: 'M4A',
      fileSize: 8200000,
      path: 'Music/Desert Static/01 Red Mesa Horizon.m4a',
      folderPath: 'Music/Desert Static',
      fileName: '01 Red Mesa Horizon.m4a',
      artworkUrl: ART_DESERT_STATIC,
      artworkSource: 'embedded',
      accentColor: '#C97B3E',
      source: 'sample',
      synth: {
        bpm: 100,
        baseFreq: 146.83, // D3
        chords: [
          [0, 3, 7, 10],
          [5, 8, 12, 15],
          [3, 7, 10, 14],
          [-2, 2, 5, 10],
        ],
        mood: 'driving',
        durationSec: 70,
      },
    },
    {
      id: 'sample-ds-02',
      title: 'Two Lane Twilight',
      artist: 'Calder & Co',
      album: 'Desert Static',
      trackNumber: 2,
      year: '2025',
      duration: 56,
      format: 'M4A',
      fileSize: 6700000,
      path: 'Music/Desert Static/02 Two Lane Twilight.m4a',
      folderPath: 'Music/Desert Static',
      fileName: '02 Two Lane Twilight.m4a',
      artworkUrl: ART_DESERT_STATIC,
      artworkSource: 'embedded',
      accentColor: '#A9673B',
      source: 'sample',
      synth: {
        bpm: 82,
        baseFreq: 196.0,
        chords: [
          [0, 4, 7, 9],
          [5, 9, 12, 14],
          [-3, 0, 4, 7],
          [-5, -1, 2, 7],
        ],
        mood: 'warm',
        durationSec: 56,
      },
    },

    // Sessions / Vinyl Cuts
    {
      id: 'sample-vs-01',
      title: 'Side A Needle Drop',
      artist: 'Nocturne Trio',
      album: 'Late Vinyl Cuts',
      trackNumber: 1,
      year: '2024',
      duration: 60,
      format: 'WAV',
      fileSize: 18400000,
      path: 'Sessions/Late Vinyl Cuts/01 Side A Needle Drop.wav',
      folderPath: 'Sessions/Late Vinyl Cuts',
      fileName: '01 Side A Needle Drop.wav',
      artworkUrl: ART_VINYL_STUDIO,
      artworkSource: 'folder',
      accentColor: '#D48A3B',
      source: 'sample',
      synth: {
        bpm: 76,
        baseFreq: 233.08, // Bb3
        chords: [
          [0, 3, 7, 10],
          [5, 9, 12, 15],
          [2, 5, 9, 12],
          [-5, -1, 2, 8],
        ],
        mood: 'vinyl',
        durationSec: 60,
      },
    },
    {
      id: 'sample-vs-02',
      title: 'Warm Groove Loop',
      artist: 'Nocturne Trio',
      album: 'Late Vinyl Cuts',
      trackNumber: 2,
      year: '2024',
      duration: 52,
      format: 'WAV',
      fileSize: 16200000,
      path: 'Sessions/Late Vinyl Cuts/02 Warm Groove Loop.wav',
      folderPath: 'Sessions/Late Vinyl Cuts',
      fileName: '02 Warm Groove Loop.wav',
      artworkUrl: ART_VINYL_STUDIO,
      artworkSource: 'folder',
      accentColor: '#B8742D',
      source: 'sample',
      synth: {
        bpm: 86,
        baseFreq: 174.61, // F3
        chords: [
          [0, 4, 7, 10],
          [5, 8, 12, 15],
          [-2, 2, 5, 9],
          [0, 3, 7, 10],
        ],
        mood: 'vinyl',
        durationSec: 52,
      },
    },

    // Music / Lo-Fi Commute (no embedded/folder JPG -> showcases deterministic cover art)
    {
      id: 'sample-lc-01',
      title: 'Suburban Rail',
      artist: 'Juno Park',
      album: 'Lo-Fi Commute',
      trackNumber: 1,
      year: '2026',
      duration: 58,
      format: 'MP3',
      fileSize: 5900000,
      path: 'Music/Lo-Fi Commute/01 Suburban Rail.mp3',
      folderPath: 'Music/Lo-Fi Commute',
      fileName: '01 Suburban Rail.mp3',
      source: 'sample',
      synth: {
        bpm: 80,
        baseFreq: 196.0,
        chords: [
          [0, 3, 7, 10],
          [5, 8, 12, 15],
          [-2, 2, 5, 10],
          [-4, 0, 3, 7],
        ],
        mood: 'vinyl',
        durationSec: 58,
      },
    },
    {
      id: 'sample-lc-02',
      title: 'Overcast Window',
      artist: 'Juno Park',
      album: 'Lo-Fi Commute',
      trackNumber: 2,
      year: '2026',
      duration: 54,
      format: 'MP3',
      fileSize: 5400000,
      path: 'Music/Lo-Fi Commute/02 Overcast Window.mp3',
      folderPath: 'Music/Lo-Fi Commute',
      fileName: '02 Overcast Window.mp3',
      source: 'sample',
      synth: {
        bpm: 74,
        baseFreq: 164.81,
        chords: [
          [0, 4, 7, 11],
          [-3, 0, 4, 7],
          [2, 5, 9, 12],
          [-5, -1, 2, 7],
        ],
        mood: 'warm',
        durationSec: 54,
      },
    },

    // Music / Sunday Acoustics (no embedded/folder JPG -> showcases deterministic cover art)
    {
      id: 'sample-sa-01',
      title: 'Porch Light Waltz',
      artist: 'Theo Mercer',
      album: 'Sunday Acoustics',
      trackNumber: 1,
      year: '2025',
      duration: 62,
      format: 'FLAC',
      fileSize: 22100000,
      path: 'Music/Sunday Acoustics/01 Porch Light Waltz.flac',
      folderPath: 'Music/Sunday Acoustics',
      fileName: '01 Porch Light Waltz.flac',
      source: 'sample',
      synth: {
        bpm: 84,
        baseFreq: 220.0,
        chords: [
          [0, 4, 7, 9],
          [5, 9, 12, 16],
          [-3, 0, 4, 7],
          [-5, -1, 2, 7],
        ],
        mood: 'bright',
        durationSec: 62,
      },
    },
    {
      id: 'sample-sa-02',
      title: 'Quiet Cedar Room',
      artist: 'Theo Mercer',
      album: 'Sunday Acoustics',
      trackNumber: 2,
      year: '2025',
      duration: 60,
      format: 'FLAC',
      fileSize: 21400000,
      path: 'Music/Sunday Acoustics/02 Quiet Cedar Room.flac',
      folderPath: 'Music/Sunday Acoustics',
      fileName: '02 Quiet Cedar Room.flac',
      source: 'sample',
      synth: {
        bpm: 72,
        baseFreq: 174.61,
        chords: [
          [0, 4, 7, 11],
          [-5, -1, 2, 7],
          [-3, 0, 4, 7],
          [0, 4, 7, 14],
        ],
        mood: 'ambient',
        durationSec: 60,
      },
    },
  ];

  const folders = buildFolderTree(tracks);
  return {
    tracks,
    folders,
    rootFolderName: 'Internal Storage',
  };
}

export function buildFolderTree(tracks: TrackItem[]): Record<string, FolderNode> {
  const folders: Record<string, FolderNode> = {
    '': {
      path: '',
      name: 'Internal Storage',
      parentPath: null,
      subfolders: [],
      trackIds: [],
    },
  };

  const ensureFolder = (folderPath: string): FolderNode => {
    if (folders[folderPath]) return folders[folderPath];
    const parts = folderPath.split('/').filter(Boolean);
    const name = parts[parts.length - 1] || 'Internal Storage';
    const parentPath = parts.length > 1 ? parts.slice(0, -1).join('/') : '';
    ensureFolder(parentPath);

    const node: FolderNode = {
      path: folderPath,
      name,
      parentPath,
      subfolders: [],
      trackIds: [],
    };
    folders[folderPath] = node;

    const parent = folders[parentPath];
    if (!parent.subfolders.includes(folderPath)) {
      parent.subfolders.push(folderPath);
    }
    return node;
  };

  for (const track of tracks) {
    const folder = ensureFolder(track.folderPath);
    folder.trackIds.push(track.id);
    if (!folder.coverUrl && track.artworkUrl) {
      folder.coverUrl = track.artworkUrl;
      folder.cropCover = track.cropArtwork;
    }
  }

  // Folders that contain subfolders MUST show the folder-waveform icon (never borrow child art).
  // Leaf folders missing cover art receive a deterministic preset from the 20-image pack.
  for (const node of Object.values(folders)) {
    node.subfolders.sort((a, b) => naturalCompare(folders[a].name, folders[b].name));
    if (node.subfolders.length > 0) {
      node.coverUrl = undefined;
      node.cropCover = false;
    } else if (!node.coverUrl && node.trackIds.length > 0) {
      node.coverUrl = getDeterministicCoverForFolder(node.path).url;
      node.cropCover = false;
    }
  }

  return folders;
}

export function getTracksInFolderRecursive(
  folderPath: string,
  folders: Record<string, FolderNode>,
  trackMap: Map<string, TrackItem>
): TrackItem[] {
  const node = folders[folderPath];
  if (!node) return [];

  const directTracks = node.trackIds
    .map((id) => trackMap.get(id))
    .filter((t): t is TrackItem => Boolean(t))
    .sort((a, b) => {
      if (a.trackNumber != null && b.trackNumber != null && a.trackNumber !== b.trackNumber) {
        return a.trackNumber - b.trackNumber;
      }
      return naturalCompare(a.fileName, b.fileName);
    });

  const subTracks: TrackItem[] = [];
  for (const subPath of node.subfolders) {
    subTracks.push(...getTracksInFolderRecursive(subPath, folders, trackMap));
  }

  return [...directTracks, ...subTracks];
}
