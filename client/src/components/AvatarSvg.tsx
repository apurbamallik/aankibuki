import type { PlayerAvatar } from '../types';
import avatarBear from '../assets/ui/avatar-bear.png';
import avatarFrog from '../assets/ui/avatar-frog.png';
import avatarOwl from '../assets/ui/avatar-owl.png';
import avatarPanda from '../assets/ui/avatar-panda.png';
import avatarTiger from '../assets/ui/avatar-tiger.png';

export const AVATAR_PRESETS = [
  { id: 'owl', label: 'Owl' },
  { id: 'panda', label: 'Panda' },
  { id: 'tiger', label: 'Royal Bengal' },
  { id: 'bear', label: 'Bhalu Bear' },
  { id: 'frog', label: 'Froggy' },
  { id: 'cool', label: 'Cool Dude' },
  { id: 'girl', label: 'Mishti' },
  { id: 'cat', label: 'Biral' },
] as const;

const AVATAR_PNG_MAP: Record<string, string> = {
  owl: avatarOwl,
  panda: avatarPanda,
  tiger: avatarTiger,
  bear: avatarBear,
  frog: avatarFrog,
};

export const AVATAR_BG_COLORS = [
  '#F6544B',
  '#FF5A5F',
  '#FFE29A',
  '#FFC1C1',
  '#BDEBE4',
  '#CFD8FF',
  '#F6C9E8',
  '#D5EFA6',
  '#FFD3A8',
  '#BFE3FA',
] as const;

export const AVATAR_ACCESSORIES = ['none', 'tilak', 'glasses', 'crown', 'flower'] as const;

const INK = '#14213D';

function LegacyVectorFace({ id }: { id: string }) {
  const eyes = (y = 36) => (
    <>
      <circle cx="25" cy={y} r="3" fill={INK} />
      <circle cx="39" cy={y} r="3" fill={INK} />
      <circle cx="26" cy={y - 1} r="1" fill="#fff" />
      <circle cx="40" cy={y - 1} r="1" fill="#fff" />
    </>
  );
  const smile = <path d="M26 44 Q32 50 38 44" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />;

  switch (id) {
    case 'cool':
      return (
        <>
          <circle cx="32" cy="36" r="20" fill="#F2B98A" stroke={INK} strokeWidth="2.4" />
          <path d="M12 34 Q10 12 32 12 Q54 12 52 34 Q44 22 32 24 Q20 22 12 34Z" fill={INK} />
          <rect x="15" y="31" width="15" height="9" rx="4" fill={INK} />
          <rect x="34" y="31" width="15" height="9" rx="4" fill={INK} />
          <path d="M30 35 H34" stroke={INK} strokeWidth="2.5" />
          <path d="M33 44 Q39 50 45 43" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
    case 'girl':
      return (
        <>
          <path d="M10 40 Q6 8 32 8 Q58 8 54 40 L54 58 H10Z" fill={INK} />
          <circle cx="32" cy="36" r="18" fill="#F7C59B" stroke={INK} strokeWidth="2.4" />
          <path d="M14 34 Q16 16 32 16 Q48 16 50 34 Q40 24 32 26 Q24 24 14 34Z" fill={INK} />
          {eyes(37)}
          <circle cx="32" cy="22" r="2.4" fill="#FF5A5F" />
          {smile}
          <circle cx="19" cy="42" r="3.6" fill="#FF8A8A" opacity=".5" />
          <circle cx="45" cy="42" r="3.6" fill="#FF8A8A" opacity=".5" />
        </>
      );
    case 'cat':
      return (
        <>
          <path d="M13 28 L14 8 L27 17Z M51 28 L50 8 L37 17Z" fill="#B9B9C9" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="32" cy="36" r="20" fill="#C9C9D8" stroke={INK} strokeWidth="2.4" />
          {eyes(34)}
          <path d="M30 40 H34 L32 43Z" fill="#FF8A8A" stroke={INK} strokeWidth="1.2" />
          <path d="M32 43 Q28 48 24 45 M32 43 Q36 48 40 45 M14 40 H22 M42 40 H50" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'baul':
    default:
      return (
        <>
          <path d="M12 40 Q10 14 32 12 Q54 14 52 40 Z" fill="#D97706" stroke={INK} strokeWidth="2.2" />
          <circle cx="32" cy="36" r="18" fill="#F2B98A" stroke={INK} strokeWidth="2.4" />
          <path d="M14 28 Q32 22 50 28" stroke="#FFC83D" strokeWidth="4" fill="none" />
          {eyes(35)}
          {smile}
        </>
      );
  }
}

interface AvatarSvgProps {
  avatar: PlayerAvatar;
  size?: number;
  className?: string;
}

export function AvatarSvg({ avatar, size = 48, className = '' }: AvatarSvgProps) {
  const { presetId, bgColor, accessory } = avatar;
  const imgSrc = AVATAR_PNG_MAP[presetId];
  const circleBg = bgColor || '#F6544B';

  return (
    <span
      className={`relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full ${className}`}
      style={{ width: size, height: size, backgroundColor: circleBg }}
      aria-label={`Avatar ${presetId}`}
    >
      {imgSrc ? (
        <img
          src={imgSrc}
          alt={`${presetId} avatar`}
          draggable={false}
          className="h-[80%] w-[80%] object-contain"
        />
      ) : (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <LegacyVectorFace id={presetId} />
        </svg>
      )}
      {accessory !== 'none' && (
        <svg viewBox="0 0 64 64" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          {accessory === 'tilak' && (
            <path d="M32 15 V22" stroke="#FFC83D" strokeWidth="3.2" strokeLinecap="round" />
          )}
          {accessory === 'glasses' && (
            <g stroke={INK} strokeWidth="2.2" fill="rgba(255,255,255,.32)">
              <circle cx="24" cy="34" r="6.5" />
              <circle cx="40" cy="34" r="6.5" />
              <line x1="30.5" y1="34" x2="33.5" y2="34" />
            </g>
          )}
          {accessory === 'crown' && (
            <polygon
              points="20,14 24,5 32,11 40,5 44,14"
              fill="#FFC83D"
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          )}
          {accessory === 'flower' && (
            <g transform="translate(48 16)">
              <circle r="6" fill="#FF5A5F" stroke={INK} strokeWidth="1.6" />
              <circle r="2.4" fill="#FFE066" />
            </g>
          )}
        </svg>
      )}
    </span>
  );
}
