import { useState, type MouseEvent } from 'react';
import cloud1Png from '../assets/ui/cloud-1.png';
import cloud2Png from '../assets/ui/cloud-2.png';
import flower1Png from '../assets/ui/flower-1.png';
import flower2Png from '../assets/ui/flower-2.png';
import heroScenePng from '../assets/ui/hero-scene.png';
import star1Png from '../assets/ui/star-1.png';
import star2Png from '../assets/ui/star-2.png';
import sunDoodlePng from '../assets/ui/sun-doodle.png';

/**
 * Polished animated right-column Hero Illustration using supplied PNG cutouts.
 * Adds warm backlit sunbeam halo, slowly rotating mandala-dashed ring, parallax depth,
 * glowing lightbulb aura, spinning flowers, twinkling stars, and drifting clouds.
 */
export function HeroIllustration() {
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ x: Math.round(nx * 14), y: Math.round(ny * 10) });
  };

  return (
    <div
      className="hero-artwork relative mx-auto w-full max-w-[660px] select-none py-2"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setParallax({ x: 0, y: 0 })}
    >
      {/* Warm atmospheric radial glow & slow rotating outer accent halo behind hero dome */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[48%] h-[78%] w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,214,102,0.34)_0%,rgba(255,236,179,0.16)_52%,transparent_74%)]"
      />
      <svg
        viewBox="0 0 400 400"
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[47%] z-0 h-[84%] w-[84%] -translate-x-1/2 -translate-y-1/2 opacity-45 dark:opacity-20"
      >
        <g className="ak-spin">
          <circle
            cx="200"
            cy="200"
            r="190"
            fill="none"
            stroke="#F4B731"
            strokeWidth="2"
            strokeDasharray="8 12"
            strokeLinecap="round"
          />
        </g>
      </svg>

      {/* Ambient drifting clouds */}
      <img
        src={cloud1Png}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="ak-cloud-drift pointer-events-none absolute -left-3 top-[10%] z-0 w-24 opacity-65 dark:opacity-20"
      />
      <img
        src={cloud2Png}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="ak-cloud-drift-slow pointer-events-none absolute right-0 top-[7%] z-0 w-28 opacity-60 dark:opacity-20"
      />

      {/* Interactive Parallax Stage */}
      <div
        className="relative z-10 transition-transform duration-300 ease-out"
        style={{ transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)` }}
      >
        {/* Warm glow behind top-center lightbulb in artwork */}
        <span
          aria-hidden="true"
          className="ak-bulb-glow pointer-events-none absolute left-[51%] top-[19%] z-0 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFE259]/65 blur-xl"
        />

        {/* Soft subtle ground shadow beneath scene platform */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[2%] left-1/2 z-0 h-6 w-[84%] -translate-x-1/2 rounded-full bg-[#14213D]/12 blur-md dark:bg-black/35"
        />

        <img
          src={heroScenePng}
          alt="Aankibuki cartoon boy and girl drawing together surrounded by Kolkata icons, Howrah Bridge, yellow taxi, fuchka, rosogolla and dhol"
          draggable={false}
          className="ak-hero-float relative z-10 h-auto w-full object-contain drop-shadow-[0_10px_20px_rgba(20,33,61,0.08)]"
        />

        {/* Subtle sun doodle peaking top-right */}
        <img
          src={sunDoodlePng}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="ak-flower-spin-rev pointer-events-none absolute -top-2 right-[4%] z-0 w-10 opacity-75 sm:w-12"
        />

        {/* Animated extracted flower & star overlays */}
        <img
          src={flower2Png}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="ak-flower-spin pointer-events-none absolute -left-2 top-[39%] z-20 w-7 drop-shadow-sm sm:w-8"
        />
        <img
          src={flower1Png}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="ak-flower-spin-rev pointer-events-none absolute -right-2 top-[45%] z-20 w-8 drop-shadow-sm sm:w-9"
        />
        <img
          src={star1Png}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="ak-twinkle pointer-events-none absolute left-[11%] top-[7%] z-20 w-5 sm:w-6"
        />
        <img
          src={star2Png}
          alt=""
          aria-hidden="true"
          draggable={false}
          style={{ animationDelay: '1.1s' }}
          className="ak-twinkle pointer-events-none absolute right-[10%] top-[18%] z-20 w-5 sm:w-6"
        />
      </div>
    </div>
  );
}
