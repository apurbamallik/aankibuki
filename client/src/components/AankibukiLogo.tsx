interface LogoProps {
  compact?: boolean;
  darkBg?: boolean;
}

export function Palette({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 68 68" width={size} height={size} aria-hidden="true" className="shrink-0">
      <g stroke="#27334F" strokeLinejoin="round" strokeLinecap="round">
        <path d="m15 51 21-39c2-4 6-5 10-3l6 3c4 2 5 6 3 10L38 60l-14 4Z" fill="#D9AA4F" strokeWidth="2.6" />
        <path d="m15 51 9 13-15 3Z" fill="#E8D2A6" strokeWidth="2.6" />
        <path d="m23 55 9 5" fill="none" stroke="#B77D45" strokeWidth="2" />
        <path d="m38 17 15 8" fill="none" stroke="#F3E7D1" strokeWidth="5" />
        <ellipse cx="33" cy="34" rx="2.3" ry="3.3" fill="#27334F" stroke="none" />
        <ellipse cx="45" cy="39" rx="2.3" ry="3.3" fill="#27334F" stroke="none" />
        <path d="M35 45c3 3 7 3 10 0" fill="none" stroke="#27334F" strokeWidth="2" />
        <path d="M43 54c-1-8 6-16 14-15 7 1 10 8 6 14-4 7-13 10-20 7Z" fill="#F0DFC2" strokeWidth="2.4" />
        <circle cx="51" cy="47" r="2.2" fill="#C87568" stroke="none" />
        <circle cx="59" cy="47" r="2.2" fill="#7C9A9A" stroke="none" />
        <circle cx="54" cy="55" r="2.2" fill="#D9AA4F" stroke="none" />
      </g>
    </svg>
  );
}

/** Compact Aankibuki pencil-and-palette mascot mark. */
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
