import logoMascotImage from '../assets/ui/aankibuki-logo.png';

interface LogoProps {
  compact?: boolean;
  darkBg?: boolean;
}

export function Palette({ size = 48 }: { size?: number }) {
  return <img src={logoMascotImage} width={size} height={Math.round(size * 2 / 3)} alt="" aria-hidden="true" className="shrink-0 object-contain [filter:saturate(.82)_drop-shadow(0_0_.55px_#111827)]" />;
}

/** Compact Aankibuki pencil-and-palette mascot mark. */
export function LogoMark({ size = 38 }: { size?: number }) {
  return <Palette size={size} />;
}

export function AankibukiLogo({ compact = false, darkBg = false }: LogoProps) {
  const text = darkBg ? 'text-white' : 'text-ink';
  if (compact) {
    return (
      <div className="inline-flex select-none items-center gap-2">
        <Palette size={48} />
        <span className={`font-display text-2xl font-extrabold italic tracking-tight sm:text-[28px] lg:text-3xl ${text}`}>Aankibuki</span>
      </div>
    );
  }
  return (
    <div className="inline-flex select-none flex-col items-start">
      <div className="flex items-center gap-2">
        <Palette size={96} />
        <span className={`font-display text-5xl font-extrabold italic leading-none tracking-tight ${text}`}>Aankibuki</span>
      </div>
      <span className="ribbon ribbon-gold -rotate-2 self-end px-5 py-0.5 text-sm" style={{ marginTop: -4 }}>
        Draw It. Guess It. Bangla Style!
      </span>
    </div>
  );
}
