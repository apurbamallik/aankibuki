import { useState, type MouseEvent } from 'react';
import heroScenePng from '../assets/ui/hero-scene.png';
import cloudOnePng from '../assets/ui/cloud-1.png';
import cloudTwoPng from '../assets/ui/cloud-2.png';
import starOnePng from '../assets/ui/star-1.png';
import starTwoPng from '../assets/ui/star-2.png';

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
      <img src={cloudOnePng} alt="" aria-hidden="true" draggable={false} className="hero-cloud hero-cloud--left absolute left-[1%] top-[8%] z-10 w-[19%]" />
      <img src={cloudTwoPng} alt="" aria-hidden="true" draggable={false} className="hero-cloud hero-cloud--right absolute right-[1%] top-[5%] z-10 w-[20%]" />
      <img src={starOnePng} alt="" aria-hidden="true" draggable={false} className="hero-star hero-star--one absolute left-[15%] top-[14%] z-10 w-[6%]" />
      <img src={starTwoPng} alt="" aria-hidden="true" draggable={false} className="hero-star hero-star--two absolute right-[17%] top-[22%] z-10 w-[5%]" />
      <img src={starOnePng} alt="" aria-hidden="true" draggable={false} className="hero-star hero-star--three absolute right-[34%] top-[3%] z-10 w-[4%]" />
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
