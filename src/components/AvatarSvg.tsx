import type { Gender } from '../types/kelasku';

interface AvatarSvgProps {
  gender?: Gender | null;
  size?: number;
  className?: string;
}

export function AvatarSvg({ gender, size = 44, className = '' }: AvatarSvgProps) {
  if (!gender) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        xmlns="http://www.w3.org/2000/svg"
        className={`rounded-full shrink-0 ${className}`}
        aria-hidden="true"
      >
        <rect width="44" height="44" rx="22" fill="var(--bg-secondary)" />
        <text x="22" y="28" textAnchor="middle" fontSize="18" fill="var(--text-muted)">
          ?
        </text>
      </svg>
    );
  }

  if (gender === 'female') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        xmlns="http://www.w3.org/2000/svg"
        className={`rounded-full shrink-0 ${className}`}
        aria-hidden="true"
      >
        <rect width="44" height="44" rx="22" fill="#FCE7F3" />
        <circle cx="22" cy="17" r="8" fill="#F9A8D4" />
        <path d="M6 40c0-8.837 7.163-12 16-12s16 3.163 16 12" fill="#EC4899" />
        <path
          d="M14 14 Q22 8 30 14"
          stroke="#F472B6"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      xmlns="http://www.w3.org/2000/svg"
      className={`rounded-full shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect width="44" height="44" rx="22" fill="#DBEAFE" />
      <circle cx="22" cy="17" r="8" fill="#93C5FD" />
      <path d="M6 40c0-8.837 7.163-12 16-12s16 3.163 16 12" fill="#3B82F6" />
    </svg>
  );
}
