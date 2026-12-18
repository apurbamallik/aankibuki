import yellowTaxiPng from '../assets/ui/yellow-taxi.png';

/** A subtle Kolkata roadside scene behind the live game workspace. */
export function KashfulRoadDecor() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-40 overflow-hidden" aria-hidden="true">
      <svg
        viewBox="0 0 1000 220"
        preserveAspectRatio="xMidYMax meet"
        className="absolute bottom-0 left-1/2 h-40 w-full max-w-[1000px] -translate-x-1/2 opacity-25"
      >
        <path d="M0 192 Q500 166 1000 192 V220 H0Z" fill="#8FAD80" />
        <path d="M0 197 Q500 171 1000 197" fill="none" stroke="#5D6673" strokeWidth="34" />
        <path d="M0 197 Q500 171 1000 197" fill="none" stroke="#F7E7B6" strokeWidth="2.5" strokeDasharray="24 20" />
        <g fill="#FFFDF7" stroke="#DCE8D9" strokeWidth="2">
          <path d="M387 174 C373 164 377 151 388 146 C383 134 397 126 405 137 C414 125 426 134 421 145 C435 150 432 165 416 174Z" />
          <path d="M444 163 C431 154 436 141 447 137 C442 125 455 117 463 128 C472 116 484 125 479 137 C493 142 490 155 475 163Z" />
          <path d="M508 171 C494 162 499 149 510 145 C505 133 518 125 526 136 C535 124 547 133 542 145 C556 150 553 163 538 171Z" />
          <path d="M568 161 C555 152 560 139 571 135 C566 123 579 115 587 126 C596 114 608 123 603 135 C617 140 614 153 599 161Z" />
        </g>
        <g fill="none" stroke="#6C9471" strokeWidth="3" strokeLinecap="round">
          <path d="M400 214 Q395 186 402 163 M458 214 Q464 181 460 145 M520 214 Q515 186 521 153 M582 214 Q589 181 584 143" />
          <path d="M398 196 Q384 190 379 180 M461 187 Q476 181 484 169 M518 199 Q503 193 498 184 M583 190 Q598 183 605 172" />
        </g>
      </svg>
      <img src={yellowTaxiPng} alt="" className="ak-game-taxi absolute bottom-6 left-0 w-20 object-contain opacity-85" draggable={false} />
    </div>
  );
}
