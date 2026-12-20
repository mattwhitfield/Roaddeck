import { FolderOpen } from 'lucide-react';
import { NavTab } from '../types/audio';

interface HeaderBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenFolder: () => void;
  queueCount: number;
  isScanning: boolean;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'now-playing', label: 'Now Playing' },
  { id: 'folders', label: 'Folders' },
  { id: 'queue', label: 'Queue' },
  { id: 'storage', label: 'Storage' },
];

export function HeaderBar({
  activeTab,
  onSelectTab,
  onOpenFolder,
  queueCount,
  isScanning,
}: HeaderBarProps) {
  return (
    <header className="relative overflow-hidden shrink-0 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sm:gap-8 border-b border-black/8 dark:border-white/8 bg-white/95 dark:bg-[#0E1116]/95 backdrop-blur-md">
      {/* Oversized transparent-background icon mark spanning the title bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden"
      >
        <img
          src="/header-icon-mark.png"
          alt=""
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] sm:w-[760px] lg:w-[980px] max-w-none h-auto opacity-[0.105] dark:opacity-[0.075]"
        />
      </div>

      {/* Zone 1: App icon + single-line wordmark */}
      <button
        type="button"
        onClick={() => onSelectTab('now-playing')}
        className="relative z-10 flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--rd-accent)] rounded-lg"
      >
        <img
          src="/favicon.ico"
          alt=""
          className="w-8 h-8 rounded-lg object-cover shrink-0 shadow-sm border border-black/10 dark:border-white/10"
        />
        <span className="text-lg font-bold tracking-tight text-[#11151B] dark:text-[#F4F6F8]">
          RoadDeck
        </span>
      </button>

      {/* Zone 2: Primary navigation tabs (desktop/head-unit landscape) */}
      <nav
        aria-label="Primary"
        className="relative z-10 hidden md:flex items-center gap-7 h-full"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative h-full px-1 flex items-center text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--rd-accent)] ${
                isActive
                  ? 'text-[#11151B] dark:text-[#F4F6F8]'
                  : 'text-[#5C6673] dark:text-[#8E98A6] hover:text-[#11151B] dark:hover:text-[#F4F6F8]'
              }`}
            >
              <span>{item.label}</span>
              {item.id === 'queue' && queueCount > 0 && (
                <span className="ml-1.5 text-xs font-mono tabular-nums text-[#74808E] dark:text-[#6E7A89]">
                  {queueCount}
                </span>
              )}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[var(--rd-accent)] rounded-t-full"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="relative z-10 flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenFolder}
          disabled={isScanning}
          className="min-h-[44px] px-4 sm:px-5 rounded-xl bg-[var(--rd-accent)] hover:bg-[var(--rd-accent-hover)] active:scale-[0.98] disabled:opacity-60 text-[var(--rd-accent-text)] font-semibold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rd-accent)]"
        >
          <FolderOpen size={18} strokeWidth={2} />
          <span>{isScanning ? 'Scanning…' : 'Open Folder'}</span>
        </button>
      </div>
    </header>
  );
}
