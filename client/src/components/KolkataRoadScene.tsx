import yellowTaxiPng from '../assets/ui/yellow-taxi.png';

interface KolkataRoadSceneProps {
  timeLeft: number;
  duration: number;
  isDrawing: boolean;
}

/** Faint Kolkata skyline and a full-width road behind the live game workspace. */
export function KolkataRoadScene({ timeLeft, duration, isDrawing }: KolkataRoadSceneProps) {
  const progress = isDrawing && duration > 0
    ? Math.max(0, Math.min(1, (duration - timeLeft) / duration))
    : 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-[0.18]"
      >
        <circle cx="790" cy="100" r="46" fill="#FFC83D" />
        <path d="M0 390 Q160 340 310 382 T620 368 T1000 380 V600 H0Z" fill="#8FAF7D" />
        <path d="M0 420 Q250 380 500 415 T1000 408 V600 H0Z" fill="#6F9A82" />
        <path d="M0 468 Q500 420 1000 468 V600 H0Z" fill="#7FA37F" />
        {/* Kolkata rooftops and Howrah Bridge silhouette */}
        <g fill="#647B78" stroke="#647B78" strokeLinejoin="round">
          <path d="M20 410 V310 H58 V286 H83 V410Z M72 410 V330 H118 V295 H150 V410Z" />
          <path d="M845 410 V326 H878 V298 H914 V410Z M900 410 V342 H946 V300 H974 V410Z" />
          <path d="M120 355 Q160 330 200 355 V410 H120Z M215 345 Q245 318 275 345 V410 H215Z" />
          <path d="M710 350 Q750 325 790 350 V410 H710Z M790 360 Q820 330 850 360 V410 H790Z" />
        </g>
        <g fill="none" stroke="#526E78" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M260 365 Q500 100 740 365 M280 365 H720 M320 365 V337 M380 365 V285 M440 365 V236 M500 365 V204 M560 365 V236 M620 365 V285 M680 365 V337" />
          <path d="M240 365 H760" strokeWidth="13" />
        </g>
        {/* Full-width road across the lower background */}
        <path d="M0 520 Q500 486 1000 520 V600 H0Z" fill="#788596" />
        <path d="M0 520 Q500 486 1000 520" fill="none" stroke="#DCE4F4" strokeWidth="4" />
        <path d="M0 548 Q500 514 1000 548" fill="none" stroke="#FFC83D" strokeWidth="9" strokeDasharray="34 26" />
        <path d="M0 582 H1000" fill="none" stroke="#526071" strokeWidth="3" opacity=".55" />
      </svg>
      <img
        src={yellowTaxiPng}
        alt=""
        className="ak-game-taxi absolute bottom-[11%] w-20 -translate-x-1/2 object-contain opacity-90"
        style={{ left: `${4 + progress * 92}%` }}
        draggable={false}
      />
    </div>
  );
}
