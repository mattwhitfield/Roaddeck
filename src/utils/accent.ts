export interface AccentPreset {
  id: string;
  label: string;
  hex: string;
  isDefault?: boolean;
}

export const DEFAULT_ACCENT_ID = 'icon-blue';
export const DEFAULT_ACCENT_HEX = '#018AFD';

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'icon-blue', label: 'Icon Blue', hex: '#018AFD', isDefault: true },
  { id: 'amber', label: 'Amber', hex: '#E8922D' },
  { id: 'emerald', label: 'Emerald', hex: '#10B981' },
  { id: 'coral', label: 'Coral', hex: '#F97352' },
  { id: 'violet', label: 'Violet', hex: '#8B7AF5' },
  { id: 'ice', label: 'Slate Ice', hex: '#64A3B8' },
];

export interface AccentSelection {
  id: string; // preset id or 'custom'
  hex: string;
}

const ACCENT_STORAGE_KEY = 'roaddeck_accent_preference_v1';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num) || full.length !== 6) {
    return { r: 1, g: 138, b: 253 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function mixHex(hex: string, target: { r: number; g: number; b: number }, amount: number): string {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(
    r + (target.r - r) * amount,
    g + (target.g - g) * amount,
    b + (target.b - b) * amount
  );
}

function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function computeAccentTokens(hex: string) {
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.toUpperCase() : DEFAULT_ACCENT_HEX;
  const { r, g, b } = hexToRgb(safeHex);
  const lum = getRelativeLuminance(safeHex);

  // Pick crisp accessible text color on solid accent fill buttons
  const onAccent = lum > 0.36 ? '#11151B' : '#FFFFFF';
  const hover = mixHex(safeHex, { r: 0, g: 0, b: 0 }, 0.14);
  // Ensure legible accent ink in both light and dark modes
  const inkLight = lum > 0.25 ? mixHex(safeHex, { r: 0, g: 0, b: 0 }, 0.3) : safeHex;
  const inkDark = lum < 0.35 ? mixHex(safeHex, { r: 255, g: 255, b: 255 }, 0.28) : safeHex;

  return {
    accent: safeHex,
    hover,
    onAccent,
    inkLight,
    inkDark,
    soft: `rgba(${r}, ${g}, ${b}, 0.14)`,
    softStrong: `rgba(${r}, ${g}, ${b}, 0.22)`,
    border: `rgba(${r}, ${g}, ${b}, 0.36)`,
    glow: `rgba(${r}, ${g}, ${b}, 0.28)`,
  };
}

export function applyAccentColor(hex: string): void {
  const tokens = computeAccentTokens(hex);
  const root = document.documentElement.style;
  root.setProperty('--rd-accent', tokens.accent);
  root.setProperty('--rd-accent-hover', tokens.hover);
  root.setProperty('--rd-accent-text', tokens.onAccent);
  root.setProperty('--rd-accent-ink-light', tokens.inkLight);
  root.setProperty('--rd-accent-ink-dark', tokens.inkDark);
  root.setProperty('--rd-accent-soft', tokens.soft);
  root.setProperty('--rd-accent-soft-strong', tokens.softStrong);
  root.setProperty('--rd-accent-border', tokens.border);
  root.setProperty('--rd-accent-glow', tokens.glow);
}

export function loadAccentPreference(): AccentSelection {
  try {
    const raw = localStorage.getItem(ACCENT_STORAGE_KEY);
    if (!raw) return { id: DEFAULT_ACCENT_ID, hex: DEFAULT_ACCENT_HEX };
    const parsed = JSON.parse(raw) as Partial<AccentSelection>;
    if (parsed && typeof parsed.hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.hex)) {
      return {
        id: typeof parsed.id === 'string' ? parsed.id : 'custom',
        hex: parsed.hex.toUpperCase(),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { id: DEFAULT_ACCENT_ID, hex: DEFAULT_ACCENT_HEX };
}

export function saveAccentPreference(selection: AccentSelection): void {
  try {
    localStorage.setItem(ACCENT_STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Ignore storage errors
  }
}
