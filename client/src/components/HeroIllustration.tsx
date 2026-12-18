import { useState, type MouseEvent } from 'react';
import boyPng from '../assets/ui/boy-character.png';
import girlPng from '../assets/ui/girl-character.png';
import bridgePng from '../assets/ui/howrah-bridge.png';

/** The original landing cartoon, composed from its separate character and bridge art. */
export function HeroIllustration() {
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setParallax({
      x: Math.round(((e.clientX - rect.left) / rect.width - 0.5) * 8),
      y: Math.round(((e.clientY - rect.top) / rect.height - 0.5) * 6),
    });
  };

  return (
    <div
      className="hero-artwork relative mx-auto aspect-[1.12/1] w-full max-w-[660px] select-none"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setParallax({ x: 0, y: 0 })}
      aria-label="A boy and a girl drawing together in front of Howrah Bridge"
      role="img"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[53%] h-[82%] w-[82%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,214,102,0.28)_0%,rgba(255,236,179,0.12)_55%,transparent_76%)]"
      />

      <div className="absolute inset-0 transition-transform duration-300 ease-out" style={{ transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)` }}>
        <img
          src={bridgePng}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="ak-bridge-float absolute left-[12%] top-[13%] z-0 w-[76%] drop-shadow-[0_5px_6px_rgba(20,33,61,0.12)]"
        />
        <img
          src={boyPng}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="ak-character-boy absolute bottom-[3%] left-[4%] z-10 w-[43%] origin-bottom drop-shadow-[0_10px_14px_rgba(20,33,61,0.13)]"
        />
        <img
          src={girlPng}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="ak-character-girl absolute bottom-[3%] right-[4%] z-10 w-[40%] origin-bottom drop-shadow-[0_10px_14px_rgba(20,33,61,0.13)]"
        />
      </div>
    </div>
  );
}
