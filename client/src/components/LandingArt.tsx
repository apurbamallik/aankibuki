/**
 * Doodle art for the landing page: bold navy outlines, flat warm fills — the same hand-drawn
 * sticker look as the reference. Every piece is a self-contained <svg> so it can be reused as an icon.
 */
const INK = '#14213D';
const S = { stroke: INK, strokeWidth: 3.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

export function Fuchka({ className = '', steam = true }: { className?: string; steam?: boolean }) {
  const puris = [[36, 52], [70, 44], [104, 52], [53, 34], [88, 32]] as const;
  return (
    <svg viewBox="0 0 140 96" className={className} aria-hidden="true" {...S} fill="none">
      {steam && (
        <g stroke="#9AA7C4" strokeWidth="3">
          {[48, 70, 92].map((x, i) => (
            <path key={x} className="ak-steam" style={{ animationDelay: `${i * 0.5}s` }} d={`M${x} 18 q-6 -6 0 -12 q6 -6 0 -12`} transform="translate(0 14)" />
          ))}
        </g>
      )}
      <ellipse cx="70" cy="66" rx="64" ry="22" fill="#fff" />
      <ellipse cx="70" cy="64" rx="48" ry="14" fill="#F4F6FB" strokeWidth="2.5" />
      {puris.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="19" fill="#F6B94C" />
          <path d={`M${x - 10} ${y - 8} q6 -8 14 -6`} stroke="#fff" strokeWidth="3" opacity=".8" />
          <circle cx={x + 7} cy={y + 6} r="3" fill="#D88A1E" stroke="none" />
          <circle cx={x - 5} cy={y + 8} r="2" fill="#D88A1E" stroke="none" />
        </g>
      ))}
      <path d="M96 70 q12 -4 22 2" stroke="#8C5A1E" strokeWidth="3" />
      <ellipse cx="118" cy="62" rx="12" ry="6" fill="#8C5A1E" />
    </svg>
  );
}

export function Rosogolla({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 96" className={className} aria-hidden="true" {...S} fill="none">
      <ellipse cx="60" cy="40" rx="46" ry="12" fill="#FFE9A8" />
      {([[38, 36], [82, 36], [60, 28]] as const).map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="19" fill="#fff" />
          <path d={`M${x - 10} ${y - 8} q6 -7 12 -6`} stroke="#E6EAF4" strokeWidth="3" />
          <path d={`M${x + 4} ${y + 10} q7 -3 11 -12`} stroke="#F3D9A6" strokeWidth="2.5" />
        </g>
      ))}
      <path d="M8 44 Q10 92 60 92 Q110 92 112 44 Q60 60 8 44Z" fill="#E0743C" />
      <path d="M20 62 Q60 76 100 62" stroke="#B8531F" strokeWidth="3" />
      <path d="M26 78 Q60 88 94 78" stroke="#B8531F" strokeWidth="2.5" />
    </svg>
  );
}

export function Dhak({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 100" className={className} aria-hidden="true" {...S} fill="none">
      <path d="M26 24 Q80 6 134 24 L134 76 Q80 94 26 76Z" fill="#C9803F" />
      <ellipse cx="26" cy="50" rx="12" ry="27" fill="#F5E6C8" />
      <ellipse cx="134" cy="50" rx="12" ry="27" fill="#F5E6C8" />
      <path d="M40 22 L52 78 L64 20 L76 82 L88 20 L100 82 L112 20 L124 78" stroke="#7A4520" strokeWidth="3" />
      <path d="M28 42 Q80 56 132 42" stroke="#FF5A5F" strokeWidth="7" />
      <g>
        <path d="M118 4 L146 40" stroke="#8C5A1E" strokeWidth="5" />
        <circle cx="116" cy="4" r="8" fill="#FF5A5F" />
        <path d="M148 6 L122 44" stroke="#8C5A1E" strokeWidth="5" />
        <circle cx="150" cy="6" r="8" fill="#FFC83D" />
      </g>
    </svg>
  );
}

export function TaxiDoodle({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 130" className={className} aria-hidden="true" {...S} fill="none">
      <ellipse cx="130" cy="118" rx="116" ry="7" fill={INK} opacity=".14" stroke="none" />
      <rect x="6" y="90" width="248" height="10" rx="5" fill="#9AA7C4" />
      <path d="M12 86 Q12 64 40 60 L68 34 Q76 26 92 26 H152 Q168 26 178 36 L206 60 Q250 64 250 86 V92 H12Z" fill="#FFC83D" />
      <g strokeWidth="0" fill={INK}>
        {Array.from({ length: 19 }).map((_, i) => (
          <rect key={i} x={14 + i * 12.4} y={i % 2 ? 72 : 80} width="12.4" height="8" />
        ))}
      </g>
      <path d="M12 72 H250 M12 88 H250" strokeWidth="2.5" />
      <path d="M80 40 H110 V62 H62Z M118 40 H152 Q160 40 166 46 L186 62 H118Z" fill="#CFE8F7" />
      <path d="M114 40 V90" strokeWidth="3" />
      <rect x="104" y="8" width="50" height="18" rx="5" fill="#fff" />
      <text x="129" y="22" textAnchor="middle" fontSize="13" fontWeight="800" fill={INK} stroke="none" fontFamily="'Baloo 2', sans-serif">TAXI</text>
      <circle cx="241" cy="76" r="7" fill="#FFF6C8" />
      <rect x="8" y="70" width="8" height="10" rx="2" fill="#FF5A5F" />
      <g>
        <circle cx="66" cy="100" r="19" fill={INK} /><circle cx="66" cy="100" r="8" fill="#E5E9F2" />
        <circle cx="198" cy="100" r="19" fill={INK} /><circle cx="198" cy="100" r="8" fill="#E5E9F2" />
      </g>
    </svg>
  );
}

function Monument({ className = '' }: { className?: string }) {
  const edge = (y: number, side: 'l' | 'r') => (side === 'l' ? 32 - (6 * (y - 70)) / 230 : 58 + (6 * (y - 70)) / 230);
  const bands = [[92, 116], [142, 166], [192, 216], [242, 266]];
  return (
    <svg viewBox="0 0 90 310" className={className} aria-hidden="true" {...S} fill="none">
      <path d="M26 300 L32 72 H58 L64 300Z" fill="#fff" />
      {bands.map(([a, b]) => (
        <path key={a} d={`M${edge(a!, 'l')} ${a} H${edge(a!, 'r')} L${edge(b!, 'r')} ${b} H${edge(b!, 'l')}Z`} fill="#FF5A5F" strokeWidth="2.5" />
      ))}
      <rect x="22" y="64" width="46" height="9" rx="3" fill="#FFC83D" />
      <path d="M30 64 Q45 14 60 64Z" fill="#FF5A5F" />
      <path d="M45 24 V8" /><circle cx="45" cy="6" r="3.5" fill="#FFC83D" />
      <rect x="12" y="296" width="66" height="10" rx="4" fill="#9AA7C4" />
    </svg>
  );
}

function Bridge({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 190" className={className} aria-hidden="true" fill="none" stroke="#6F81AD" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 150 Q96 -6 150 32 Q204 -6 278 150" />
      <path d="M70 160 L98 36 H202 L230 160" fill="#DCE4F4" />
      <path d="M98 36 L150 160 L202 36 M70 160 L126 36 M230 160 L174 36" strokeWidth="2.2" />
      <path d="M40 150 V160 M60 130 V160 M84 100 V160 M116 66 V160 M184 66 V160 M216 100 V160 M240 130 V160 M260 150 V160" strokeWidth="2.2" />
      <path d="M0 162 H300" strokeWidth="7" stroke="#8FA0C6" />
    </svg>
  );
}

function Kid({ skin, hair, top, girl = false }: { skin: string; hair: string; top: string; girl?: boolean }) {
  return (
    <g {...S}>
      {girl && <path d="M18 82 Q4 170 22 268 L128 268 Q146 170 132 82Z" fill={hair} />}
      <path d="M6 270 Q6 126 75 122 Q144 126 144 270Z" fill={top} />
      {girl ? (
        <>
          <path d="M44 126 Q75 150 106 126" />
          <path d="M20 130 Q10 190 26 262 H46 Q42 190 52 128Z M130 130 Q140 190 124 262 H104 Q108 190 98 128Z" fill={hair} />
          <path d="M60 170 Q75 182 90 170" strokeWidth="2.5" />
        </>
      ) : (
        <>
          <path d="M44 126 Q75 158 106 126" />
          <path d="M50 190 H100 L108 262 H42Z" fill="#D63C3C" strokeWidth="3" />
          <path d="M64 140 V160 M86 140 V160" strokeWidth="3" />
        </>
      )}
      <rect x="61" y="102" width="28" height="28" rx="9" fill={skin} />
      <circle cx="29" cy="78" r="9" fill={skin} />
      <circle cx="121" cy="78" r="9" fill={skin} />
      <ellipse cx="75" cy="74" rx="46" ry="44" fill={skin} />
      {girl ? (
        <>
          <path d="M26 78 Q22 26 75 24 Q128 26 124 78 Q112 52 92 52 Q74 58 62 44 Q44 58 26 78Z" fill={hair} />
          <circle cx="75" cy="50" r="3.2" fill="#FF5A5F" strokeWidth="0" />
          <g transform="translate(112 36)">
            {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-8" rx="5.5" ry="8" fill="#FF5A5F" strokeWidth="2.5" transform={`rotate(${a})`} />)}
            <circle r="4" fill="#FFC83D" strokeWidth="2" />
          </g>
          <circle cx="27" cy="92" r="3.2" fill="#FFC83D" strokeWidth="2" /><circle cx="123" cy="92" r="3.2" fill="#FFC83D" strokeWidth="2" />
        </>
      ) : (
        <>
          <path d="M28 70 Q20 28 60 26 Q76 6 98 24 Q130 30 122 70 Q108 44 76 48 Q46 44 28 70Z" fill={hair} />
          <path d="M72 24 Q66 8 82 6" />
        </>
      )}
      <ellipse cx="55" cy="78" rx="9" ry="11" fill="#fff" /><ellipse cx="95" cy="78" rx="9" ry="11" fill="#fff" />
      <circle cx="57" cy="80" r="6" fill={INK} /><circle cx="97" cy="80" r="6" fill={INK} />
      <circle cx="59" cy="77" r="2.2" fill="#fff" strokeWidth="0" /><circle cx="99" cy="77" r="2.2" fill="#fff" strokeWidth="0" />
      <path d="M44 62 Q55 55 66 62 M84 62 Q95 55 106 62" strokeWidth="3" />
      {girl && <path d="M44 70 l-5 -4 M106 70 l5 -4" strokeWidth="2.5" />}
      <path d="M52 98 Q75 128 98 98Z" fill="#7A1F2B" />
      <path d="M56 99 H94 Q92 106 75 106 Q58 106 56 99Z" fill="#fff" strokeWidth="0" />
      <path d="M63 112 Q75 104 87 112 Q75 124 63 112Z" fill="#FF7A8A" strokeWidth="0" />
      <circle cx="38" cy="98" r="7" fill="#FF8A8A" opacity=".5" strokeWidth="0" /><circle cx="112" cy="98" r="7" fill="#FF8A8A" opacity=".5" strokeWidth="0" />
    </g>
  );
}

function Marigold({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g className="hero-hover-target">
      <g transform={`translate(${x} ${y}) scale(${s})`} {...S} strokeWidth={2.5}>
        {Array.from({ length: 8 }).map((_, i) => <ellipse key={i} cx="0" cy="-11" rx="6" ry="10" fill={i % 2 ? '#FF9F1C' : '#FFB84D'} transform={`rotate(${i * 45})`} />)}
        <circle r="6" fill="#E0561B" />
      </g>
    </g>
  );
}

function Spark({ x, y, d = 0 }: { x: number; y: number; d?: number }) {
  return (
      <g className="hero-hover-target hero-hover-target--spark">
        <g transform={`translate(${x} ${y})`}>
          <path className="ak-twinkle" style={{ animationDelay: `${d}s` }} d="M0 -10 Q2 -2 10 0 Q2 2 0 10 Q-2 2 -10 0 Q-2 -2 0 -10Z" fill="#FFC83D" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </g>
      </g>
  );
}

export function HeroScene({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 640 560" className={className} role="img" aria-label="Two friends drawing together in Kolkata, with a taxi, fuchka, rosogolla and a dhak">
      <circle cx="326" cy="262" r="238" fill="#FFE29A" />
      <circle cx="326" cy="262" r="256" fill="none" stroke="#F2B01E" strokeWidth="3" strokeDasharray="3 12" strokeLinecap="round" opacity=".7" />
      <circle cx="64" cy="120" r="30" fill="#CFF1EA" /><circle cx="592" cy="404" r="26" fill="#FFD1CF" /><circle cx="606" cy="110" r="16" fill="#E3DDFB" />

      <svg x="330" y="70" width="300" height="190" viewBox="0 0 300 190" overflow="visible" className="hero-hover-target"><Bridge /></svg>
      <svg x="4" y="76" width="92" height="310" viewBox="0 0 90 310" className="hero-hover-target"><Monument /></svg>

      {/* road */}
      <g className="hero-hover-target">
        <rect x="0" y="478" width="640" height="70" rx="30" fill="#DCE4F4" />
        <path d="M0 520 H640" stroke="#FFC83D" strokeWidth="5" strokeDasharray="26 18" />
      </g>

      {/* birds */}
      <g className="ak-fly" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round">
        <path d="M250 70 q8 -10 16 0 q8 -10 16 0" /><path d="M300 44 q6 -8 12 0 q6 -8 12 0" />
      </g>

      {/* kids */}
      <g className="hero-hover-target hero-hover-target--boy">
        <g transform="translate(110 156) scale(1.05)"><g className="ak-bob"><Kid skin="#F5C197" hair="#1B1B2F" top="#E94B4B" />
          <g {...S}><circle cx="150" cy="148" r="12" fill="#F5C197" /><path d="M156 140 L186 100" stroke="#FFC83D" strokeWidth="9" /><path d="M184 96 l8 -10 l4 10z" fill="#F5C197" /></g>
        </g></g>
      </g>
      <g className="hero-hover-target hero-hover-target--girl">
        <g transform="translate(372 146) scale(1.05)"><g className="ak-bob" style={{ animationDelay: '.8s' }}><Kid skin="#F2B98A" hair="#1B1B2F" top="#FFC83D" girl />
          <g {...S}><circle cx="104" cy="128" r="13" fill="#F2B98A" /><path d="M96 124 q8 -6 16 0" strokeWidth="2.5" /></g>
        </g></g>
      </g>

      {/* table */}
      <g className="hero-hover-target" {...S}><rect x="150" y="428" width="430" height="26" rx="12" fill="#E9A04F" /><path d="M170 440 H560" stroke="#C97F33" strokeWidth="3" /></g>

      {/* laptop */}
      <g className="hero-hover-target">
        <g {...S} transform="translate(206 326)">
          <rect x="0" y="0" width="170" height="104" rx="10" fill="#2A3A66" />
          <rect x="10" y="10" width="150" height="84" rx="4" fill="#fff" strokeWidth="2.5" />
          <path className="ak-draw" d="M28 72 Q46 22 70 60 T112 38 T142 64" fill="none" stroke="#FF5A5F" strokeWidth="6" />
          <path d="M-16 112 H186 L172 104 H0Z" fill="#9AA7C4" />
        </g>
      </g>

      {/* bulb */}
      <g className="hero-hover-target">
        <g transform="translate(322 118)">
          <circle className="ak-bulb" r="30" fill="#FFE066" opacity=".4" />
          <g {...S}><circle r="19" fill="#FFE066" /><rect x="-9" y="18" width="18" height="11" rx="3" fill="#9AA7C4" /><path d="M-34 -16 L-48 -24 M34 -16 L48 -24 M0 -36 V-52" stroke="#FFC83D" strokeWidth="5" /></g>
        </g>
      </g>

      {/* bottom row */}
      <svg x="0" y="392" width="262" height="131" viewBox="0 0 260 130" className="hero-hover-target"><TaxiDoodle /></svg>
      <svg x="266" y="426" width="150" height="102" viewBox="0 0 140 96" className="hero-hover-target"><g className="ak-bob"><Fuchka /></g></svg>
      <svg x="418" y="432" width="116" height="92" viewBox="0 0 120 96" className="hero-hover-target"><Rosogolla /></svg>
      <svg x="528" y="424" width="112" height="70" viewBox="0 0 160 100" className="hero-hover-target"><g className="ak-tilt"><Dhak /></g></svg>

      <Marigold x={52} y={420} s={0.9} /><Marigold x={596} y={250} s={1.1} /><Marigold x={560} y={330} s={0.7} />
      <Spark x={206} y={150} /><Spark x={560} y={170} d={.8} /><Spark x={120} y={90} d={1.4} /><Spark x={470} y={92} d={.4} />
    </svg>
  );
}

/* ---------- small icons for categories & steps ---------- */
export function Clapper({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" {...S} fill="none">
      <rect x="8" y="26" width="48" height="30" rx="4" fill="#fff" />
      <path d="M8 26 L14 10 L56 18 L50 26Z" fill={INK} /><path d="M20 12 l-5 14 M32 14 l-5 14 M44 16 l-5 12" stroke="#fff" strokeWidth="4" />
      <path d="M26 36 L40 42 L26 48Z" fill="#FF5A5F" />
    </svg>
  );
}
export function Shankha({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" {...S} fill="none">
      <path d="M12 44 Q6 20 28 12 Q50 6 54 26 Q58 46 36 54 Q20 58 12 44Z" fill="#fff" />
      <path d="M22 40 Q22 24 38 22 M28 46 Q34 38 44 40" strokeWidth="2.8" />
      <path d="M52 20 Q60 14 58 8" stroke="#FF5A5F" strokeWidth="5" />
    </svg>
  );
}
export function Flame({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" {...S} fill="none">
      <path d="M32 6 Q40 22 50 30 Q58 40 50 50 Q42 60 32 58 Q20 58 14 48 Q10 36 22 26 Q24 36 30 36 Q34 22 32 6Z" fill="#FF8A3D" />
      <path d="M32 58 Q22 56 24 46 Q26 38 32 34 Q40 40 40 48 Q40 56 32 58Z" fill="#FFC83D" strokeWidth="2.8" />
    </svg>
  );
}
export function PencilIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" {...S} fill="none">
      <path d="M10 54 L14 40 L44 10 L54 20 L24 50Z" fill="#FFC83D" />
      <path d="M44 10 L54 20 L58 16 Q60 10 54 6 Q48 2 44 10Z" fill="#FF5A5F" /><path d="M10 54 L14 40 L24 50Z" fill="#F5C197" />
      <path d="M38 16 L48 26" />
    </svg>
  );
}
export function GuessBubble({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" {...S} fill="none">
      <path d="M8 12 H56 V42 H30 L18 54 V42 H8Z" fill="#fff" />
      <text x="32" y="36" textAnchor="middle" fontSize="26" fontWeight="800" fill="#2F6FD6" stroke="none" fontFamily="'Baloo 2', sans-serif">?!</text>
    </svg>
  );
}
