import { useState } from 'react';
import cloudPng from '../assets/ui/landing-decor/cloud.png';
import flowerPng from '../assets/ui/landing-decor/flower.png';
import heroScenePng from '../assets/ui/landing-decor/hero-scene.png';
import starPng from '../assets/ui/landing-decor/star.png';
import fallbackHeroScenePng from '../assets/ui/hero-scene.png';

/** One complete scene image, with lightweight decorative motion layered around it. */
export function HeroIllustration() {
  const [sceneSrc, setSceneSrc] = useState(heroScenePng);

  return (
    <div
      className="hero-artwork relative mx-auto aspect-[3/2] w-full max-w-[660px] select-none"
      role="img"
      aria-label="Two friends drawing beside a Kolkata road, with a taxi, Howrah Bridge and Bengali sweets"
    >
      <img
        className="hero-scene-image"
        src={sceneSrc}
        alt=""
        draggable={false}
        loading="eager"
        onError={() => {
          if (sceneSrc !== fallbackHeroScenePng) setSceneSrc(fallbackHeroScenePng);
        }}
      />
      <img className="hero-cloud hero-cloud--left" src={cloudPng} alt="" draggable={false} />
      <img className="hero-cloud hero-cloud--right" src={cloudPng} alt="" draggable={false} />
      <img className="hero-star hero-star--one" src={starPng} alt="" draggable={false} />
      <img className="hero-star hero-star--two" src={starPng} alt="" draggable={false} />
      <img className="hero-flower" src={flowerPng} alt="" draggable={false} />
    </div>
  );
}
