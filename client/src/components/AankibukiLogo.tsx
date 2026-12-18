interface LogoProps {
  compact?: boolean;
  darkBg?: boolean;
}

export function Palette({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 68 68" width={size} height={size} aria-hidden="true" className="shrink-0">
      <rect x="10" y="11" width="43" height="48" rx="9" fill="#14213D" opacity=".12" />
      <path d="M13 8.5h34a6 6 0 0 1 6 6v41a6 6 0 0 1-6 6H13a6 6 0 0 1-6-6v-41a6 6 0 0 1 6-6Z" fill="#FFF9E9" stroke="#14213D" strokeWidth="3" />
      <path d="M15 18h30" stroke="#FFC83D" strokeWidth="3" strokeLinecap="round" />
      <path d="M15 48c6-7 10 6 16-1 3-4 4-8 9-9" fill="none" stroke="#FF5A5F" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="17" cy="54" r="2.2" fill="#2EC4B6" />
      <circle cx="24" cy="54" r="2.2" fill="#FFC83D" />
      <path d="M35 48 51 22" stroke="#14213D" strokeWidth="10" strokeLinecap="round" />
      <path d="M35 48 51 22" stroke="#FFC83D" strokeWidth="6" strokeLinecap="round" />
      <path d="m48 17 5-8 6 4-4 9-4 2Z" fill="#FF5A5F" stroke="#14213D" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="m46 25 7 4" stroke="#14213D" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Compact drawing-pad and brush mark. */
export function LogoMark({ size = 34 }: { size?: number }) {
  return <Palette size={size} />;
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
