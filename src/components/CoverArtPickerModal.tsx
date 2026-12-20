import { useRef, useState } from 'react';
import { Check, ImagePlus, RotateCcw, X } from 'lucide-react';
import {
  COVER_PRESETS,
  FolderCoverOverride,
  getDeterministicCoverForFolder,
  resizeImageFileToDataUrl,
} from '../utils/coverArtPack';

interface CoverArtPickerModalProps {
  folderPath: string;
  folderName: string;
  currentOverride?: FolderCoverOverride;
  onSelect: (override: FolderCoverOverride | null) => void;
  onClose: () => void;
}

export function CoverArtPickerModal({
  folderPath,
  folderName,
  currentOverride,
  onSelect,
  onClose,
}: CoverArtPickerModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const autoPreset = getDeterministicCoverForFolder(folderPath);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 512);
      onSelect({ type: 'image', dataUrl });
      onClose();
    } catch {
      setUploadError('Could not load that image file. Try a JPG, PNG, or WebP.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Choose cover art for ${folderName}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-[#13171D] border border-black/10 dark:border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-black/8 dark:border-white/8 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-[#11151B] dark:text-[#F4F6F8] truncate">
              Cover art for {folderName}
            </h2>
            <p className="text-xs sm:text-sm text-[#5C6673] dark:text-[#96A0AC] truncate">
              Choose one of 20 built-in covers, upload your own image, or reset to automatic.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cover art picker"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#5C6673] dark:text-[#96A0AC] hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X size={22} />
          </button>
        </div>

        {/* Actions */}
        <div className="shrink-0 px-5 sm:px-6 py-3.5 border-b border-black/8 dark:border-white/8 flex flex-wrap items-center gap-2.5">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="min-h-[44px] px-4 rounded-xl bg-[var(--rd-accent)] hover:bg-[var(--rd-accent-hover)] text-[var(--rd-accent-text)] font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors"
          >
            <ImagePlus size={18} />
            Upload Image
          </button>
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              onClose();
            }}
            className="min-h-[44px] px-4 rounded-xl bg-black/5 dark:bg-white/[0.06] hover:bg-black/10 dark:hover:bg-white/12 text-[#11151B] dark:text-[#F4F6F8] font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw size={16} />
            Use Automatic
          </button>
          {uploadError && (
            <span className="text-xs font-medium text-red-600 dark:text-red-400">
              {uploadError}
            </span>
          )}
        </div>

        {/* Grid of 20 curated covers */}
        <div className="flex-1 overflow-y-auto cockpit-scroll p-5 sm:p-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3.5">
            {COVER_PRESETS.map((preset) => {
              const isSelected =
                currentOverride?.type === 'preset'
                  ? currentOverride.presetId === preset.id
                  : !currentOverride && autoPreset.id === preset.id;
              const isAuto = autoPreset.id === preset.id;

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSelect({ type: 'preset', presetId: preset.id });
                    onClose();
                  }}
                  aria-pressed={isSelected}
                  className={`group text-left rounded-xl p-1.5 border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--rd-accent)] ${
                    isSelected
                      ? 'border-[var(--rd-accent)] bg-[var(--rd-accent-soft)]'
                      : 'border-transparent hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="relative aspect-square rounded-lg overflow-hidden shadow-sm">
                    <img
                      src={preset.url}
                      alt={preset.name}
                      className="w-full h-full object-cover"
                    />
                    {isSelected && (
                      <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-[var(--rd-accent)] text-[var(--rd-accent-text)] flex items-center justify-center shadow-md">
                        <Check size={16} strokeWidth={2.75} />
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 px-0.5 flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-[#11151B] dark:text-[#F4F6F8] truncate">
                      {preset.name}
                    </span>
                    {isAuto && (
                      <span className="text-[10px] text-[#6B7583] dark:text-[#8E98A6] shrink-0">
                        Auto
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
