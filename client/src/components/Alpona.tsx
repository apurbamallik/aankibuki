/** Bengali folk-art decorations: repeating PNG alpona strip, mandala, kaash phool, kite, word ticker. */
import borderTile from '../assets/ui/border-tile.png';

export function AlponaStrip({ className = '' }: { className?: string }) {
  return (
    <div
      className={`h-4 w-full sm:h-[18px] ${className}`}
      aria-hidden="true"
      style={{
        backgroundImage: `url(${borderTile})`,
        backgroundRepeat: 'repeat-x',
        backgroundPosition: 'left center',
        backgroundSize: 'auto 100%',
      }}
    />
  );
}

export function Mandala({ className = '' }: { className?: string }) {
  const ring = (n: number, rx: number, ry: number, cy: number) =>
    Array.from({ length: n }, (_, i) => (
      <ellipse key={`${n}-${i}`} cx="180" cy={cy} rx={rx} ry={ry} transform={`rotate(${(i * 360) / n} 180 180)`} />
    ));
  return (
    <svg viewBox="0 0 360 360" className={`ak-spin ${className}`} aria-hidden="true" fill="none" stroke="#E0A100" strokeWidth="1.6">
      <circle cx="180" cy="180" r="172" strokeDasharray="2 7" strokeLinecap="round" />
      <circle cx="180" cy="180" r="150" />
      {ring(16, 15, 40, 62)}
      {ring(12, 11, 30, 104)}
      <circle cx="180" cy="180" r="62" />
      {ring(8, 8, 18, 140)}
      <circle cx="180" cy="180" r="10" fill="#FF5A5F" stroke="none" />
    </svg>
  );
}

export function KaashPhool({ className = '' }: { className?: string }) {
  const stems = [
    { x: 14, h: 96, d: 0 }, { x: 34, h: 128, d: 0.6 }, { x: 54, h: 108, d: 1.2 }, { x: 74, h: 140, d: 0.3 }, { x: 94, h: 100, d: 0.9 },
  ];
  return (
    <svg viewBox="0 0 110 160" className={className} aria-hidden="true">
      {stems.map(({ x, h, d }) => (
        <g key={x} className="ak-sway" style={{ animationDelay: `${d}s` }}>
          <path d={`M${x} 160 Q${x + 3} ${160 - h / 2} ${x} ${160 - h}`} stroke="#8DB07A" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d={`M${x} ${160 - h} Q${x - 11} ${160 - h - 22} ${x} ${160 - h - 40} Q${x + 11} ${160 - h - 22} ${x} ${160 - h}Z`} fill="#fff" stroke="#E3E7EE" strokeWidth="1.5" />
          <path d={`M${x} ${160 - h - 6} V${160 - h - 34}`} stroke="#E3E7EE" strokeWidth="1.2" />
        </g>
      ))}
    </svg>
  );
}

export function Kite({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 130" className={className} aria-hidden="true">
      <path d="M30 66 Q22 80 30 92 T30 116" fill="none" stroke="#14213D" strokeWidth="1.6" />
      <circle cx="27" cy="80" r="3" fill="#FFC83D" /><circle cx="33" cy="94" r="3" fill="#FF5A5F" /><circle cx="28" cy="108" r="3" fill="#2EC4B6" />
      <polygon points="30,2 56,30 30,66 4,30" fill="#FF5A5F" stroke="#14213D" strokeWidth="2.4" strokeLinejoin="round" />
      <polygon points="30,2 56,30 30,30" fill="#FFC83D" />
      <polygon points="4,30 30,30 30,66" fill="#2F6FD6" opacity=".9" />
      <path d="M30 2 V66 M4 30 H56" stroke="#14213D" strokeWidth="1.6" />
    </svg>
  );
}

export function Cloud({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 50" className={className} aria-hidden="true" fill="#fff">
      <path d="M20 44 Q4 44 6 30 Q8 18 24 20 Q28 4 48 8 Q64 0 76 14 Q94 10 100 26 Q116 28 112 40 Q110 46 100 44Z" />
    </svg>
  );
}

const WORDS = [
  ['🐟', 'Ilish'], ['🍥', 'Rosogolla'], ['🥣', 'Jhalmuri'], ['🌉', 'Howrah Bridge'], ['🛺', 'Rickshaw'], ['🥟', 'Fuchka'],
  ['🪔', 'Durga Puja'], ['🥁', 'Dhak'], ['🐚', 'Shankha'], ['🍚', 'Panta Bhat'], ['🚋', 'Tram'], ['☕', 'Cha & Adda'], ['🌼', 'Shiuli'],
] as const;

export function WordBand() {
  const row = [...WORDS, ...WORDS];
  return (
    <div className="overflow-hidden bg-nil text-white" aria-hidden="true">
      <AlponaStrip />
      <div className="ak-marquee flex w-max items-center gap-8 py-1.5 font-display text-base font-bold">
        {row.map(([e, w], i) => (
          <span key={i} className="flex items-center gap-2 whitespace-nowrap">
            <span>{e}</span>
            {w}
            <span className="text-haldi">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
