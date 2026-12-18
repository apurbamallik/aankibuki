import cloudPng from '../assets/ui/landing-decor/cloud.png';
import flowerPng from '../assets/ui/landing-decor/flower.png';
import heroScenePng from '../assets/ui/landing-decor/hero-scene.png';
import starPng from '../assets/ui/landing-decor/star.png';

/** One complete scene image, with lightweight decorative motion layered around it. */
export function HeroIllustration() {
  return (
    <div
      className="hero-artwork relative mx-auto aspect-[3/2] w-full max-w-[660px] select-none"
      role="img"
      aria-label="Two friends drawing beside a Kolkata road, with a taxi, Howrah Bridge and Bengali sweets"
    >
      <img className="hero-scene-image" src={heroScenePng} alt="" draggable={false} />
      <img className="hero-cloud hero-cloud--left" src={cloudPng} alt="" draggable={false} />
      <img className="hero-cloud hero-cloud--right" src={cloudPng} alt="" draggable={false} />
      <img className="hero-star hero-star--one" src={starPng} alt="" draggable={false} />
      <img className="hero-star hero-star--two" src={starPng} alt="" draggable={false} />
      <img className="hero-flower" src={flowerPng} alt="" draggable={false} />
      <svg className="hero-laptop-drawing" viewBox="0 0 280 135" aria-hidden="true">
        <rect x="7" y="7" width="266" height="121" rx="8" fill="#fff" />
        <path className="hero-laptop-drawing-line" d="M24 88 C44 38 70 36 91 78 S141 112 162 58 S211 34 237 93" />
      </svg>
    </div>
  );
}
