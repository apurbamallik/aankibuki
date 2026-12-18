import { useState, type MouseEvent } from 'react';
import heroScenePng from '../assets/ui/hero-scene.png';

/** The original full landing cartoon scene. */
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
      className="hero-artwork relative mx-auto aspect-[18/13] w-full max-w-[660px] select-none"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setParallax({ x: 0, y: 0 })}
      aria-label="A boy and a girl drawing together in front of Howrah Bridge, with a taxi and Bengali treats"
      role="img"
    >
      <img
        src={heroScenePng}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="absolute inset-0 h-full w-full object-contain transition-transform duration-300 ease-out"
        style={{ transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)` }}
      />
    </div>
  );
}
