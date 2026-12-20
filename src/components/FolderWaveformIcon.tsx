interface FolderWaveformIconProps {
  className?: string;
  label?: string;
}

/**
 * Matches the visual art style of the RoadDeck app icon (deep navy #07213E
 * backdrop + bold dynamic accent silhouette), replacing the car on the left
 * with a folder silhouette seamlessly morphing into a rounded audio waveform.
 */
export function FolderWaveformIcon({
  className = '',
  label = 'Folder containing subfolders',
}: FolderWaveformIconProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`relative overflow-hidden bg-[#07213E] flex items-center justify-center ${className}`}
    >
      <svg
        viewBox="0 0 256 256"
        className="w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width="256" height="256" fill="#07213E" />
        {/* Folder silhouette on the left seamlessly joined into the audio waveform */}
        <g fill="var(--rd-accent)">
          {/* Rounded folder body + top-left tab */}
          <path d="M36 92 C36 81 45 72 56 72 H92 C98 72 103 75 107 80 L116 92 H138 C148 92 156 100 156 110 V172 C156 182 148 190 138 190 H54 C44 190 36 182 36 172 Z" />
        </g>
        {/* Cutout notch creating sleek waveform entry into the right edge of the folder */}
        <path
          d="M116 141 H134 L144 114 L156 174 L170 92 L184 188 L198 112 L210 162 L218 141 H232"
          fill="none"
          stroke="#07213E"
          strokeWidth="16"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Bold accent waveform emerging from inside the folder */}
        <path
          d="M118 141 H134 L144 114 L156 174 L170 92 L184 188 L198 112 L210 162 L218 141 H230"
          fill="none"
          stroke="var(--rd-accent)"
          strokeWidth="8.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
