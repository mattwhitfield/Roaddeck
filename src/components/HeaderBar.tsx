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
    <header className="shrink-0 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sm:gap-8 border-b border-black/8 dark:border-white/8 bg-white/90 dark:bg-[#0E1116]/90 backdrop-blur-md">
      {/* Zone 1: Single-line wordmark */}
      <button
        type="button"
        onClick={() => onSelectTab('now-playing')}
        className="text-lg font-bold tracking-tight text-[#11151B] dark:text-[#F4F6F8] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E8922D] rounded-sm"
      >
        RoadDeck
      </button>

      {/* Zone 2: Primary navigation tabs (desktop/head-unit landscape) */}
      <nav
        aria-label="Primary"
        className="hidden md:flex items-center gap-7 h-full"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative h-full px-1 flex items-center text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#E8922D] ${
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
                  className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#E8922D] rounded-t-full"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenFolder}
          disabled={isScanning}
          className="min-h-[44px] px-4 sm:px-5 rounded-xl bg-[#E8922D] hover:bg-[#D9821E] active:scale-[0.98] disabled:opacity-60 text-[#11151B] font-semibold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8922D]"
        >
          <FolderOpen size={18} strokeWidth={2} />
          <span>{isScanning ? 'Scanning…' : 'Open Folder'}</span>
        </button>
      </div>
    </header>
  );
}
