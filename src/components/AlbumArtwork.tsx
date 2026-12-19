import { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';

interface AlbumArtworkProps {
  src?: string | null;
  alt: string;
  className?: string;
  cropFrame?: boolean;
  iconSize?: number;
}

export function AlbumArtwork({
  src,
  alt,
  className = '',
  cropFrame = false,
  iconSize = 36,
}: AlbumArtworkProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#E2E6EC] to-[#CFD6DF] dark:from-[#1D222B] dark:to-[#11151B] text-[#64707D] dark:text-[#66717F] ${className}`}
        aria-label={alt}
      >
        <div
          className="absolute inset-0 opacity-20 dark:opacity-15"
          style={{
            backgroundImage:
              'repeating-radial-gradient(circle at 50% 50%, currentColor 0, currentColor 1px, transparent 1px, transparent 12px)',
          }}
        />
        <Disc3 size={iconSize} strokeWidth={1.5} className="relative z-10" />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-[#E5E7EB] dark:bg-[#161A20] ${className}`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-transform duration-300 ${
          cropFrame ? 'scale-[1.16]' : 'scale-100'
        }`}
      />
    </div>
  );
}
