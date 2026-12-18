/** Flat cartoon art for the Kolkata-flavoured screens. All inline SVG, no external assets. */

export function Skyline({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 800 160" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      {/* Howrah-style cantilever bridge */}
      <g fill="none" stroke="#B7C4DE" strokeWidth="5" strokeLinecap="round">
        <path d="M430 120 L470 40 L520 40 L560 120" />
        <path d="M470 40 L470 120 M520 40 L520 120" />
        <path d="M400 120 Q470 20 520 40 Q570 20 640 120" strokeWidth="4" />
        <path d="M430 100 L760 100" strokeWidth="4" />
        <path d="M460 60 L460 100 M490 50 L490 100 M550 55 L550 100 M580 70 L580 100 M610 85 L610 100" strokeWidth="2.5" />
      </g>
      <path d="M380 126 H800" stroke="#B7C4DE" strokeWidth="6" />
      {/* Victoria Memorial style dome */}
      <g fill="#C9D3E8">
        <rect x="90" y="96" width="150" height="34" />
        <rect x="120" y="80" width="90" height="18" />
        <path d="M135 80 Q165 28 195 80Z" />
        <rect x="163" y="18" width="4" height="14" />
        <circle cx="165" cy="16" r="4" />
        <rect x="96" y="84" width="14" height="46" />
        <rect x="220" y="84" width="14" height="46" />
        <circle cx="103" cy="80" r="9" />
        <circle cx="227" cy="80" r="9" />
      </g>
      {/* trees */}
      <g fill="#A9D9B5">
        <circle cx="30" cy="112" r="20" />
        <circle cx="55" cy="118" r="16" />
        <circle cx="300" cy="116" r="18" />
        <circle cx="330" cy="120" r="14" />
      </g>
      <rect x="0" y="128" width="800" height="32" fill="#E4EAF5" />
    </svg>
  );
}

export function Taxi({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 100" className={className} aria-hidden="true">
      <ellipse cx="100" cy="90" rx="86" ry="6" fill="#14213D" opacity=".12" />
      <path d="M14 68 Q14 52 34 50 L58 28 Q64 22 74 22 H122 Q134 22 142 30 L164 50 Q186 52 186 68 V76 H14Z" fill="#FFC83D" stroke="#14213D" strokeWidth="4" strokeLinejoin="round" />
      <path d="M66 32 H92 V50 H52Z M100 32 H124 Q130 32 134 37 L148 50 H100Z" fill="#CFE8F7" stroke="#14213D" strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="80" y="14" width="40" height="10" rx="3" fill="#fff" stroke="#14213D" strokeWidth="3" />
      <path d="M14 62 H186" stroke="#14213D" strokeWidth="5" strokeDasharray="10 8" />
      <circle cx="52" cy="76" r="14" fill="#14213D" /><circle cx="52" cy="76" r="6" fill="#E5E9F2" />
      <circle cx="150" cy="76" r="14" fill="#14213D" /><circle cx="150" cy="76" r="6" fill="#E5E9F2" />
      <rect x="176" y="56" width="10" height="7" rx="2" fill="#fff" stroke="#14213D" strokeWidth="2" />
    </svg>
  );
}

export function Tram({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 120" className={className} aria-hidden="true">
      <path d="M20 8 L200 8" stroke="#14213D" strokeWidth="3" />
      <path d="M110 8 V24" stroke="#14213D" strokeWidth="3" />
      <rect x="14" y="24" width="192" height="72" rx="16" fill="#2F6FD6" stroke="#14213D" strokeWidth="4" />
      <rect x="14" y="66" width="192" height="30" fill="#FFC83D" stroke="#14213D" strokeWidth="4" />
      <g fill="#E8F4FF" stroke="#14213D" strokeWidth="3">
        <rect x="26" y="34" width="38" height="28" rx="5" /><rect x="72" y="34" width="38" height="28" rx="5" />
        <rect x="118" y="34" width="38" height="28" rx="5" /><rect x="164" y="34" width="32" height="28" rx="5" />
      </g>
      <circle cx="54" cy="102" r="10" fill="#14213D" /><circle cx="166" cy="102" r="10" fill="#14213D" />
    </svg>
  );
}

function Kid({ x, skin, hair, top, girl = false, delay = 0 }: { x: number; skin: string; hair: string; top: string; girl?: boolean; delay?: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <g className="ak-bob" style={{ animationDelay: `${delay}s` }}>
      {girl && <path d="M20 70 Q8 130 34 170 L60 170 L60 72Z M120 70 Q132 130 106 170 L84 170 L84 72Z" fill={hair} />}
      <path d="M10 250 Q10 168 70 164 Q130 168 130 250Z" fill={top} stroke="#14213D" strokeWidth="4" />
      <rect x="56" y="140" width="28" height="30" rx="8" fill={skin} stroke="#14213D" strokeWidth="4" />
      <circle cx="70" cy="100" r="50" fill={skin} stroke="#14213D" strokeWidth="4" />
      {girl ? (
        <path d="M22 98 Q20 50 70 48 Q120 50 118 98 Q100 66 70 70 Q40 66 22 98Z" fill={hair} stroke="#14213D" strokeWidth="4" strokeLinejoin="round" />
      ) : (
        <path d="M22 92 Q20 46 72 46 Q122 46 118 92 Q104 62 72 66 Q44 62 22 92Z" fill={hair} stroke="#14213D" strokeWidth="4" strokeLinejoin="round" />
      )}
      <ellipse cx="50" cy="104" rx="6" ry="8" fill="#14213D" />
      <ellipse cx="90" cy="104" rx="6" ry="8" fill="#14213D" />
      <circle cx="52" cy="101" r="2.2" fill="#fff" /><circle cx="92" cy="101" r="2.2" fill="#fff" />
      <path d="M48 124 Q70 148 92 124Z" fill="#fff" stroke="#14213D" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="36" cy="120" r="7" fill="#FF8A8A" opacity=".55" /><circle cx="104" cy="120" r="7" fill="#FF8A8A" opacity=".55" />
      {girl && <circle cx="70" cy="76" r="4" fill="#FF5A5F" />}
      </g>
    </g>
  );
}

export function KidsHero({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 440 300" className={className} role="img" aria-label="Two friends playing a drawing game">
      <circle cx="220" cy="150" r="130" fill="#FFE29A" opacity=".55" />
      <Kid x={20} skin="#F7C59B" hair="#1B1B2F" top="#E94B4B" />
      <Kid x={280} skin="#F2B98A" hair="#1B1B2F" top="#FFC83D" girl delay={0.8} />
      {/* laptop */}
      <g transform="translate(70 196)">
        <rect x="0" y="0" width="120" height="70" rx="8" fill="#2A3A66" stroke="#14213D" strokeWidth="4" />
        <path className="ak-draw" d="M18 48 Q36 14 54 40 T92 22" fill="none" stroke="#FFC83D" strokeWidth="5" strokeLinecap="round" />
        <path d="M-10 78 H130 L120 70 H0Z" fill="#9AA7C4" stroke="#14213D" strokeWidth="4" strokeLinejoin="round" />
      </g>
      {/* idea bulb */}
      <g transform="translate(212 70)">
        <circle className="ak-bulb" cx="0" cy="0" r="26" fill="#FFE066" opacity=".35" />
        <circle cx="0" cy="0" r="17" fill="#FFE066" stroke="#14213D" strokeWidth="4" />
        <rect x="-8" y="16" width="16" height="10" rx="3" fill="#9AA7C4" stroke="#14213D" strokeWidth="3" />
        <path d="M-30 -14 L-42 -20 M30 -14 L42 -20 M0 -32 V-44 M-26 10 L-38 16 M26 10 L38 16" stroke="#FFC83D" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function Trophy({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 110" className={className} aria-hidden="true">
      <path d="M26 14 H74 V44 Q74 70 50 74 Q26 70 26 44Z" fill="#FFC83D" stroke="#14213D" strokeWidth="4" strokeLinejoin="round" />
      <path d="M26 24 H10 Q8 50 28 54 M74 24 H90 Q92 50 72 54" fill="none" stroke="#14213D" strokeWidth="4" strokeLinecap="round" />
      <rect x="44" y="74" width="12" height="16" fill="#E0A100" stroke="#14213D" strokeWidth="4" />
      <rect x="28" y="90" width="44" height="14" rx="4" fill="#14213D" />
      <path d="M50 26 l5 10 11 1.5 -8 8 2 11 -10 -5.5 -10 5.5 2 -11 -8 -8 11 -1.5Z" fill="#fff" opacity=".85" />
    </svg>
  );
}

const BITS = Array.from({ length: 44 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 53) % 40) / 10,
  dur: 4 + ((i * 29) % 30) / 10,
  color: ['#FF5A5F', '#FFC83D', '#2EC4B6', '#2F6FD6', '#8B5CF6'][i % 5]!,
  w: 6 + (i % 3) * 3,
}));

export function Confetti({ burst = false }: { burst?: boolean } = {}) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {BITS.map((b, i) => (
        <span
          key={i}
          className={`confetti-bit${burst ? ' confetti-bit--burst' : ''}`}
          style={{ left: `${b.left}%`, width: b.w, height: b.w * 1.6, background: b.color, animationDelay: burst ? `${(i % 8) * 45}ms` : `${b.delay}s`, animationDuration: burst ? `${1.35 + (i % 5) * 0.12}s` : `${b.dur}s`, borderRadius: 2 }}
        />
      ))}
    </div>
  );
}

const CATEGORY_EMOJI: Array<[string, string]> = [
  ['Food', '🍛'], ['Kolkata', '🚕'], ['Festival', '🪔'], ['Culture', '🎭'], ['Relationship', '👨‍👩‍👧'], ['Slang', '💬'],
  ['Trending', '🔥'], ['Meme', '😂'], ['Movie', '🎬'], ['Celebrit', '⭐'], ['Sport', '🏏'], ['Place', '🌉'],
  ['Animal', '🐅'], ['Bird', '🦜'], ['Everyday', '🧴'], ['Household', '🏠'], ['Profession', '👷'], ['Transport', '🚋'],
  ['Nature', '🌳'], ['Historical', '📜'], ['Mytholog', '🔱'], ['Literature', '📚'], ['Fictional', '🦸'], ['Funny', '🤣'], ['Youth', '😎'],
];

export function categoryEmoji(category: string): string {
  return CATEGORY_EMOJI.find(([k]) => category.includes(k))?.[1] ?? '🎨';
}
