interface LogoProps {
  compact?: boolean;
  darkBg?: boolean;
}

export function Palette({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 68 68" width={size} height={size} aria-hidden="true" className="shrink-0">
      <polygon points="20,17 25,5 34,13 43,5 48,17" fill="#FFC83D" stroke="#14213D" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M14 42 C12 28,24 20,38 21 C52 22,58 32,55 43 C53 49,46 49,44 53 C42 58,33 60,24 57 C17 55,15 49,14 42Z" fill="#FFF3D6" stroke="#14213D" strokeWidth="3" />
      <circle cx="24" cy="33" r="4.2" fill="#FF5A5F" /><circle cx="37" cy="29" r="4.2" fill="#FFC83D" />
      <circle cx="47" cy="37" r="4.2" fill="#2EC4B6" /><circle cx="26" cy="47" r="3.6" fill="#14213D" />
      <path d="M40 55 L58 30 C60 27,63 30,61 33 L45 57Z" fill="#FF5A5F" stroke="#14213D" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

/** Small crown mark for the navy game header. */
export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 32" width={size} height={size * 0.8} aria-hidden="true" className="shrink-0">
      <polygon points="3,26 6,6 14,16 20,3 26,16 34,6 37,26" fill="#FFC83D" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="3" y="26" width="34" height="5" rx="2" fill="#FFC83D" />
    </svg>
  );
}

export function AankibukiLogo({ compact = false, darkBg = false }: LogoProps) {
  const text = darkBg ? 'text-white' : 'text-ink';
  if (compact) {
    return (
      <div className="inline-flex select-none items-center gap-2">
        <Palette size={34} />
        <span className={`font-display text-2xl font-extrabold italic tracking-tight sm:text-[28px] lg:text-3xl ${text}`}>Aankibuki</span>
      </div>
    );
  }
  return (
    <div className="inline-flex select-none flex-col items-start">
      <div className="flex items-center gap-2">
        <Palette size={64} />
        <span className={`font-display text-5xl font-extrabold italic leading-none tracking-tight ${text}`}>Aankibuki</span>
      </div>
      <span className="ribbon ribbon-gold -rotate-2 self-end px-5 py-0.5 text-sm" style={{ marginTop: -4 }}>
        Draw It. Guess It. Bangla Style!
      </span>
    </div>
  );
}
