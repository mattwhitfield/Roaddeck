export interface CoverPreset {
  id: string;
  name: string;
  url: string;
}

function encodeSvgDataUrl(svg: string): string {
  const minified = svg.replace(/\s+/g, ' ').trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(minified)}`;
}

/**
 * 20 distinct, high-craft minimalist album cover artworks generated locally
 * as crisp resolution-independent SVGs (works offline, zero broken links).
 */
export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'midnight-contour',
    name: 'Midnight Contour',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#071B34"/><stop offset="1" stop-color="#0D3B66"/></linearGradient></defs>
      <rect width="512" height="512" fill="url(#g)"/>
      <g fill="none" stroke="#38BDF8" stroke-opacity="0.45" stroke-width="3">
        <path d="M-20 120 Q130 40 260 140 T540 110"/>
        <path d="M-20 170 Q140 90 270 190 T540 160"/>
        <path d="M-20 220 Q150 140 280 240 T540 210"/>
        <path d="M-20 270 Q160 190 290 290 T540 260"/>
        <path d="M-20 320 Q170 240 300 340 T540 310"/>
        <path d="M-20 370 Q180 290 310 390 T540 360"/>
        <path d="M-20 420 Q190 340 320 440 T540 410"/>
      </g>
      <circle cx="380" cy="142" r="46" fill="#018AFD" fill-opacity="0.85"/>
    </svg>`),
  },
  {
    id: 'solar-horizon',
    name: 'Solar Horizon',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E1B2E"/><stop offset="0.58" stop-color="#C8553D"/><stop offset="1" stop-color="#F2A65A"/></linearGradient></defs>
      <rect width="512" height="512" fill="url(#s)"/>
      <circle cx="256" cy="274" r="118" fill="#FFD166" fill-opacity="0.92"/>
      <rect y="274" width="512" height="238" fill="#14111D"/>
      <g fill="#F2A65A" fill-opacity="0.32">
        <rect x="118" y="294" width="276" height="8" rx="4"/>
        <rect x="150" y="318" width="212" height="7" rx="3.5"/>
        <rect x="184" y="340" width="144" height="6" rx="3"/>
        <rect x="212" y="362" width="88" height="5" rx="2.5"/>
      </g>
    </svg>`),
  },
  {
    id: 'signal-rings',
    name: 'Signal Rings',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#09131F"/>
      <g fill="none" stroke-width="18">
        <circle cx="256" cy="256" r="200" stroke="#0B3B66"/>
        <circle cx="256" cy="256" r="152" stroke="#0E5A9E"/>
        <circle cx="256" cy="256" r="104" stroke="#018AFD"/>
        <circle cx="256" cy="256" r="56" stroke="#7CC4FF"/>
      </g>
      <circle cx="256" cy="256" r="18" fill="#FFFFFF"/>
    </svg>`),
  },
  {
    id: 'brutalist-arch',
    name: 'Brutalist Arch',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#1C1F26"/>
      <path d="M96 512 V240 A160 160 0 0 1 416 240 V512 Z" fill="#2E3542"/>
      <path d="M156 512 V256 A100 100 0 0 1 356 256 V512 Z" fill="#E8922D"/>
      <path d="M214 512 V290 A42 42 0 0 1 298 290 V512 Z" fill="#111419"/>
      <circle cx="256" cy="112" r="22" fill="#F4F6F8" fill-opacity="0.85"/>
    </svg>`),
  },
  {
    id: 'emerald-ridge',
    name: 'Emerald Ridge',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <defs><linearGradient id="e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A2322"/><stop offset="1" stop-color="#154D46"/></linearGradient></defs>
      <rect width="512" height="512" fill="url(#e)"/>
      <circle cx="364" cy="136" r="54" fill="#6EE7B7" fill-opacity="0.82"/>
      <polygon points="0,370 156,196 312,350 432,248 512,330 512,512 0,512" fill="#0F3530"/>
      <polygon points="0,420 120,308 268,426 392,298 512,402 512,512 0,512" fill="#081E1C"/>
      <polygon points="0,468 184,370 364,468 512,396 512,512 0,512" fill="#041110"/>
    </svg>`),
  },
  {
    id: 'prism-drift',
    name: 'Prism Drift',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <defs><linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#18122B"/><stop offset="1" stop-color="#393053"/></linearGradient></defs>
      <rect width="512" height="512" fill="url(#p)"/>
      <polygon points="256,82 430,384 82,384" fill="#635985" fill-opacity="0.55"/>
      <polygon points="256,136 382,354 130,354" fill="none" stroke="#C4B5FD" stroke-width="6"/>
      <line x1="0" y1="274" x2="196" y2="256" stroke="#FFFFFF" stroke-width="6"/>
      <polygon points="316,256 512,216 512,324" fill="#8B7AF5" fill-opacity="0.72"/>
      <polygon points="316,256 512,256 512,292" fill="#38BDF8" fill-opacity="0.8"/>
    </svg>`),
  },
  {
    id: 'vinyl-groove',
    name: 'Vinyl Groove',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#151518"/>
      <circle cx="256" cy="256" r="204" fill="#09090B" stroke="#2D2D35" stroke-width="4"/>
      <g fill="none" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="2">
        <circle cx="256" cy="256" r="184"/><circle cx="256" cy="256" r="168"/>
        <circle cx="256" cy="256" r="152"/><circle cx="256" cy="256" r="136"/>
        <circle cx="256" cy="256" r="120"/><circle cx="256" cy="256" r="104"/>
      </g>
      <circle cx="256" cy="256" r="76" fill="#E05D44"/>
      <circle cx="256" cy="256" r="14" fill="#151518"/>
    </svg>`),
  },
  {
    id: 'lunar-phase',
    name: 'Lunar Phase',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#0C1017"/>
      <g fill="#E2E8F0">
        <circle cx="96" cy="256" r="36" fill-opacity="0.18"/>
        <path d="M180 220 A36 36 0 1 0 180 292 A22 36 0 1 1 180 220 Z" fill-opacity="0.6"/>
        <circle cx="256" cy="256" r="46" fill-opacity="0.96"/>
        <path d="M332 220 A36 36 0 1 1 332 292 A22 36 0 1 0 332 220 Z" fill-opacity="0.6"/>
        <circle cx="416" cy="256" r="36" fill-opacity="0.18"/>
      </g>
      <line x1="60" y1="364" x2="452" y2="364" stroke="#334155" stroke-width="2"/>
    </svg>`),
  },
  {
    id: 'cobalt-wave',
    name: 'Cobalt Wave',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#081C38"/>
      <path d="M0 160 C128 80 256 240 384 160 C448 120 480 140 512 160 V512 H0 Z" fill="#0E3E78"/>
      <path d="M0 256 C128 176 256 336 384 256 C448 216 480 236 512 256 V512 H0 Z" fill="#018AFD"/>
      <path d="M0 364 C140 294 260 416 400 344 C456 318 486 332 512 344 V512 H0 Z" fill="#5CC2FF"/>
    </svg>`),
  },
  {
    id: 'desert-dunes',
    name: 'Desert Dunes',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <defs><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2D1E2F"/><stop offset="1" stop-color="#A85C3E"/></linearGradient></defs>
      <rect width="512" height="512" fill="url(#d)"/>
      <circle cx="152" cy="144" r="44" fill="#FDE68A" fill-opacity="0.88"/>
      <path d="M0 320 Q160 220 340 326 T512 300 V512 H0 Z" fill="#B5603E"/>
      <path d="M0 390 Q200 288 380 392 T512 368 V512 H0 Z" fill="#7D3B2B"/>
      <path d="M0 448 Q240 382 512 436 V512 H0 Z" fill="#3D1C1B"/>
    </svg>`),
  },
  {
    id: 'kinetic-bars',
    name: 'Kinetic Bars',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#101318"/>
      <g fill="#F4F6F8">
        <rect x="64" y="210" width="28" height="92" rx="14" fill-opacity="0.45"/>
        <rect x="116" y="148" width="28" height="216" rx="14" fill="#018AFD"/>
        <rect x="168" y="98" width="28" height="316" rx="14" fill-opacity="0.92"/>
        <rect x="220" y="182" width="28" height="148" rx="14" fill="#018AFD"/>
        <rect x="272" y="124" width="28" height="264" rx="14" fill-opacity="0.85"/>
        <rect x="324" y="200" width="28" height="112" rx="14" fill="#018AFD"/>
        <rect x="376" y="156" width="28" height="200" rx="14" fill-opacity="0.68"/>
        <rect x="428" y="226" width="28" height="60" rx="14" fill-opacity="0.4"/>
      </g>
    </svg>`),
  },
  {
    id: 'nordic-fjord',
    name: 'Nordic Fjord',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <defs><linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E293B"/><stop offset="1" stop-color="#64748B"/></linearGradient></defs>
      <rect width="512" height="512" fill="url(#n)"/>
      <polygon points="0,120 198,296 0,340" fill="#0F172A"/>
      <polygon points="512,96 290,296 512,340" fill="#1E293B"/>
      <rect y="330" width="512" height="182" fill="#0B1320"/>
      <rect x="190" y="346" width="132" height="6" rx="3" fill="#CBD5E1" fill-opacity="0.45"/>
      <rect x="216" y="368" width="80" height="5" rx="2.5" fill="#CBD5E1" fill-opacity="0.28"/>
      <circle cx="256" cy="148" r="24" fill="#F1F5F9" fill-opacity="0.85"/>
    </svg>`),
  },
  {
    id: 'bauhaus-blocks',
    name: 'Bauhaus Grid',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#EAE4D8"/>
      <rect x="48" y="48" width="200" height="200" fill="#D1493E"/>
      <circle cx="364" cy="148" r="100" fill="#1D4ED8"/>
      <polygon points="48,464 248,264 248,464" fill="#141414"/>
      <rect x="264" y="264" width="200" height="200" rx="100" fill="#E8922D"/>
    </svg>`),
  },
  {
    id: 'amber-pulse',
    name: 'Amber Pulse',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <defs><radialGradient id="a" cx="50%" cy="50%" r="55%"><stop offset="0" stop-color="#F59E0B"/><stop offset="0.5" stop-color="#9A3412"/><stop offset="1" stop-color="#140C08"/></radialGradient></defs>
      <rect width="512" height="512" fill="url(#a)"/>
      <circle cx="256" cy="256" r="128" fill="none" stroke="#FDE68A" stroke-opacity="0.4" stroke-width="2"/>
      <circle cx="256" cy="256" r="76" fill="none" stroke="#FDE68A" stroke-opacity="0.7" stroke-width="3"/>
      <circle cx="256" cy="256" r="24" fill="#FFFBEB"/>
    </svg>`),
  },
  {
    id: 'pacific-grid',
    name: 'Pacific Grid',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#09111E"/>
      <g stroke="#0EA5E9" stroke-opacity="0.35" stroke-width="2">
        <line x1="0" y1="280" x2="512" y2="280"/>
        <line x1="0" y1="316" x2="512" y2="316"/>
        <line x1="0" y1="362" x2="512" y2="362"/>
        <line x1="0" y1="422" x2="512" y2="422"/>
        <line x1="256" y1="248" x2="256" y2="512"/>
        <line x1="256" y1="248" x2="100" y2="512"/>
        <line x1="256" y1="248" x2="412" y2="512"/>
        <line x1="256" y1="248" x2="-40" y2="512"/>
        <line x1="256" y1="248" x2="552" y2="512"/>
      </g>
      <circle cx="256" cy="186" r="88" fill="#38BDF8" fill-opacity="0.88"/>
      <rect y="248" width="512" height="10" fill="#09111E"/>
    </svg>`),
  },
  {
    id: 'glass-stripes',
    name: 'Glass Stripes',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#13161F"/>
      <g transform="rotate(-24 256 256)">
        <rect x="-120" y="60" width="760" height="44" fill="#1E293B"/>
        <rect x="-120" y="132" width="760" height="44" fill="#334155"/>
        <rect x="-120" y="204" width="760" height="58" fill="#018AFD"/>
        <rect x="-120" y="290" width="760" height="44" fill="#38BDF8" fill-opacity="0.72"/>
        <rect x="-120" y="362" width="760" height="44" fill="#1E293B"/>
      </g>
    </svg>`),
  },
  {
    id: 'monolith-mist',
    name: 'Monolith Mist',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <defs><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#334155"/><stop offset="0.65" stop-color="#64748B"/><stop offset="1" stop-color="#CBD5E1"/></linearGradient></defs>
      <rect width="512" height="512" fill="url(#m)"/>
      <rect x="176" y="108" width="160" height="310" fill="#0F172A"/>
      <rect x="176" y="108" width="160" height="6" fill="#F8FAFC" fill-opacity="0.55"/>
      <rect y="368" width="512" height="144" fill="#0F172A" fill-opacity="0.32"/>
    </svg>`),
  },
  {
    id: 'coral-echo',
    name: 'Coral Echo',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#2A1215"/>
      <circle cx="164" cy="348" r="240" fill="#7F1D1D" fill-opacity="0.65"/>
      <circle cx="164" cy="348" r="176" fill="#DC2626" fill-opacity="0.55"/>
      <circle cx="164" cy="348" r="116" fill="#F97352" fill-opacity="0.88"/>
      <circle cx="164" cy="348" r="56" fill="#FED7AA"/>
    </svg>`),
  },
  {
    id: 'starfield-orbit',
    name: 'Starfield Orbit',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#090B14"/>
      <g fill="none" stroke="#818CF8" stroke-opacity="0.45" stroke-width="2.5">
        <ellipse cx="256" cy="256" rx="196" ry="72" transform="rotate(-22 256 256)"/>
        <ellipse cx="256" cy="256" rx="196" ry="72" transform="rotate(28 256 256)"/>
      </g>
      <circle cx="256" cy="256" r="58" fill="#4F46E5"/>
      <circle cx="256" cy="256" r="58" fill="#C7D2FE" fill-opacity="0.22"/>
      <circle cx="408" cy="184" r="12" fill="#FDE68A"/>
      <circle cx="122" cy="162" r="8" fill="#38BDF8"/>
    </svg>`),
  },
  {
    id: 'jade-bamboo',
    name: 'Jade Frequency',
    url: encodeSvgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#0A1A14"/>
      <g fill="none" stroke-linecap="round" stroke-width="10">
        <path d="M56 256 Q106 116 156 256 T256 256 T356 256 T456 256" stroke="#10B981" stroke-opacity="0.9"/>
        <path d="M56 256 Q106 176 156 256 T256 256 T356 256 T456 256" stroke="#6EE7B7" stroke-opacity="0.65"/>
        <path d="M56 256 Q106 346 156 256 T256 256 T356 256 T456 256" stroke="#059669" stroke-opacity="0.5"/>
      </g>
      <circle cx="256" cy="256" r="10" fill="#ECFDF5"/>
    </svg>`),
  },
];

/**
 * Stable FNV-1a string hash so every folder path always maps deterministically
 * to the exact same cover image across reloads and rescans.
 */
export function hashFolderPath(folderPath: string): number {
  let hash = 2166136261;
  const input = folderPath.toLowerCase().trim() || 'root';
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getDeterministicCoverForFolder(folderPath: string): CoverPreset {
  const index = hashFolderPath(folderPath) % COVER_PRESETS.length;
  return COVER_PRESETS[index];
}

export function getCoverPresetById(id: string): CoverPreset | undefined {
  return COVER_PRESETS.find((p) => p.id === id);
}

const CUSTOM_COVERS_KEY = 'roaddeck_folder_cover_overrides_v1';

export type FolderCoverOverride =
  | { type: 'preset'; presetId: string }
  | { type: 'image'; dataUrl: string };

export function loadFolderCoverOverrides(): Record<string, FolderCoverOverride> {
  try {
    const raw = localStorage.getItem(CUSTOM_COVERS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, FolderCoverOverride>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveFolderCoverOverrides(overrides: Record<string, FolderCoverOverride>): void {
  try {
    localStorage.setItem(CUSTOM_COVERS_KEY, JSON.stringify(overrides));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resolveOverrideUrl(override?: FolderCoverOverride): string | undefined {
  if (!override) return undefined;
  if (override.type === 'preset') {
    return getCoverPresetById(override.presetId)?.url;
  }
  return override.dataUrl;
}

/**
 * Downscales an uploaded image file to a compact 512x512 JPEG data URL so it
 * persists safely in localStorage across car restarts.
 */
export async function resizeImageFileToDataUrl(file: File, maxSize = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const size = Math.min(img.width, img.height);
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        const target = Math.min(maxSize, Math.max(128, size));
        const canvas = document.createElement('canvas');
        canvas.width = target;
        canvas.height = target;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, sx, sy, size, size, 0, 0, target, target);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
