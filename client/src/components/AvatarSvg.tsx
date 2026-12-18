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
  { id: 'dhaki', label: 'Dhaki' },
  { id: 'jamdani', label: 'Jamdani' },
  { id: 'chhau', label: 'Chhau Dancer' },
  { id: 'fuchka', label: 'Fuchka Fan' },
  { id: 'ilish', label: 'Ilish Captain' },
  { id: 'kantha', label: 'Kantha Stitch' },
  { id: 'tram', label: 'Tram Conductor' },
  { id: 'majhi', label: 'River Majhi' },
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
    case 'dhaki':
      return (
        <>
          <path d="M11 31 Q10 8 32 8 Q54 8 53 31 L47 25 H17Z" fill="#F7F1E8" stroke={INK} strokeWidth="2.4" />
          <path d="M13 25 H51 M17 20 H47" stroke="#C83D45" strokeWidth="3.5" />
          <circle cx="32" cy="38" r="18" fill="#D99A6C" stroke={INK} strokeWidth="2.4" />
          {eyes(37)}{smile}
          <path d="M17 56 Q32 47 47 56" fill="none" stroke="#F7F1E8" strokeWidth="5" />
          <path d="M20 54 L44 60 M44 54 L20 60" stroke="#C83D45" strokeWidth="2" />
        </>
      );
    case 'jamdani':
      return (
        <>
          <path d="M11 36 Q8 11 32 10 Q56 11 53 36 L48 27 Q32 18 16 28Z" fill="#172C58" stroke={INK} strokeWidth="2.3" />
          <circle cx="32" cy="37" r="18" fill="#E8B28C" stroke={INK} strokeWidth="2.3" />
          {eyes(37)}{smile}
          <path d="M13 55 Q32 45 51 55 L55 64 H9Z" fill="#F8F1E6" stroke="#B83A46" strokeWidth="3" />
          <path d="M14 56 H50 M18 61 H46" stroke="#D7A94D" strokeWidth="1.5" />
          <circle cx="32" cy="23" r="2" fill="#D7A94D" />
        </>
      );
    case 'chhau':
      return (
        <>
          <path d="M12 29 Q18 7 32 10 Q46 7 52 29 L45 23 H19Z" fill="#D7A94D" stroke={INK} strokeWidth="2.2" />
          <path d="M15 28 Q32 20 49 28 L46 48 Q32 59 18 48Z" fill="#F0E5D0" stroke={INK} strokeWidth="2.4" />
          <path d="M19 34 Q24 28 29 34 M35 34 Q40 28 45 34" fill="none" stroke="#B63A43" strokeWidth="3" strokeLinecap="round" />
          <circle cx="24" cy="35" r="2" fill={INK} /><circle cx="40" cy="35" r="2" fill={INK} />
          <path d="M26 44 Q32 48 38 44" fill="none" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M20 50 H44" stroke="#B63A43" strokeWidth="3" />
        </>
      );
    case 'fuchka':
      return (
        <>
          <path d="M12 27 Q15 9 32 12 Q49 9 52 27Z" fill="#D99A42" stroke={INK} strokeWidth="2.3" />
          <circle cx="22" cy="20" r="3.5" fill="#F5D17B" /><circle cx="33" cy="17" r="3.5" fill="#F5D17B" /><circle cx="43" cy="21" r="3.5" fill="#F5D17B" />
          <circle cx="32" cy="39" r="17" fill="#D99A6C" stroke={INK} strokeWidth="2.3" />
          {eyes(38)}{smile}
          <path d="M19 54 Q32 48 45 54" fill="none" stroke="#167B62" strokeWidth="4" />
        </>
      );
    case 'ilish':
      return (
        <>
          <path d="M13 25 Q32 8 48 23 L57 17 L55 31 L59 42 L48 37 Q31 54 13 36 L7 31Z" fill="#C9D3D9" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M18 25 Q32 32 49 23 M18 36 Q32 31 49 37" fill="none" stroke="#8A9BA5" strokeWidth="1.6" />
          <circle cx="42" cy="29" r="2" fill={INK} />
          <circle cx="32" cy="44" r="15" fill="#D99A6C" stroke={INK} strokeWidth="2.3" />
          {eyes(44)}
          <path d="M27 50 Q32 53 37 50" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    case 'kantha':
      return (
        <>
          <path d="M12 31 Q14 10 32 10 Q50 10 52 31Z" fill="#EAD7B7" stroke={INK} strokeWidth="2.3" />
          <path d="M15 24 L22 15 L29 25 L36 15 L43 25 L50 17" fill="none" stroke="#C8444A" strokeWidth="2.4" />
          <circle cx="32" cy="39" r="17" fill="#C98562" stroke={INK} strokeWidth="2.3" />
          {eyes(39)}{smile}
          <path d="M17 54 Q32 49 47 54 L51 64 H13Z" fill="#EAD7B7" stroke="#C8444A" strokeWidth="2.5" />
          <path d="M20 56 L25 61 L30 56 L35 61 L40 56 L45 61" fill="none" stroke="#397C73" strokeWidth="2" />
        </>
      );
    case 'tram':
      return (
        <>
          <path d="M13 28 L17 15 Q32 8 47 15 L51 28Z" fill="#315E91" stroke={INK} strokeWidth="2.4" />
          <path d="M11 28 H53 V33 H11Z" fill="#D7A94D" stroke={INK} strokeWidth="2" />
          <circle cx="32" cy="40" r="17" fill="#D99A6C" stroke={INK} strokeWidth="2.3" />
          {eyes(40)}{smile}
          <path d="M18 56 Q32 49 46 56 L49 64 H15Z" fill="#315E91" stroke={INK} strokeWidth="2" />
          <path d="M32 56 V63" stroke="#D7A94D" strokeWidth="2" />
        </>
      );
    case 'majhi':
      return (
        <>
          <path d="M12 26 Q21 11 49 18 L53 29 Q33 22 12 31Z" fill="#C9833F" stroke={INK} strokeWidth="2.3" />
          <path d="M16 26 Q32 20 51 26" fill="none" stroke="#F1D9AD" strokeWidth="2" />
          <circle cx="32" cy="40" r="17" fill="#B97853" stroke={INK} strokeWidth="2.3" />
          {eyes(40)}
          <path d="M26 49 Q32 52 38 49" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M14 57 Q32 49 50 57 L54 64 H10Z" fill="#2E706E" stroke={INK} strokeWidth="2" />
          <path d="M50 43 L58 56" stroke="#9B673B" strokeWidth="3" strokeLinecap="round" />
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
