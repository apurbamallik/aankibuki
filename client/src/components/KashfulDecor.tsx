interface KashfulDecorProps {
  className?: string;
}

/** Soft kash flower clusters that sway gently like they do in an autumn breeze. */
export function KashfulDecor({ className = '' }: KashfulDecorProps) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      <svg
        viewBox="0 0 180 250"
        className="ak-kash-cluster absolute -bottom-1 left-0 h-48 w-36 opacity-40 sm:h-60 sm:w-44 md:h-80 md:w-60"
      >
        <g className="ak-kash-sway" style={{ animationDelay: '-1.2s' }}>
          <path d="M40 250 C43 195 35 135 51 61" fill="none" stroke="#6C9471" strokeWidth="3" />
          <path d="M51 64 C36 57 31 44 38 37 C45 30 51 40 53 47 C59 32 70 37 69 47 C78 49 73 62 54 66Z" fill="#FFFDF7" stroke="#DCE8D9" strokeWidth="1.5" />
          <path d="M49 62 Q39 47 40 40 M52 62 Q51 43 57 38 M55 63 Q67 51 68 44" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M40 184 Q20 169 18 153 Q34 156 42 172 M42 211 Q59 191 74 191 Q66 207 43 219" fill="#8FAF7D" stroke="#6C9471" strokeWidth="2" />
        </g>
        <g className="ak-kash-sway-reverse" style={{ animationDelay: '-2.4s' }}>
          <path d="M91 250 C88 191 98 112 91 28" fill="none" stroke="#6C9471" strokeWidth="3" />
          <path d="M91 31 C74 24 69 12 77 6 C84 1 90 9 92 15 C100 2 111 8 109 18 C119 22 111 33 94 34Z" fill="#FFFDF7" stroke="#DCE8D9" strokeWidth="1.5" />
          <path d="M90 31 Q79 17 80 9 M93 31 Q92 12 98 7 M96 32 Q108 19 108 13" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M91 169 Q72 151 75 137 Q91 142 94 159 M93 211 Q111 191 128 194 Q117 209 94 219" fill="#8FAF7D" stroke="#6C9471" strokeWidth="2" />
        </g>
        <g className="ak-kash-sway" style={{ animationDelay: '-3.1s' }}>
          <path d="M145 250 C139 201 151 149 143 72" fill="none" stroke="#6C9471" strokeWidth="3" />
          <path d="M143 75 C128 68 124 55 131 48 C138 42 144 51 145 57 C153 43 164 49 162 59 C171 63 164 74 146 77Z" fill="#FFFDF7" stroke="#DCE8D9" strokeWidth="1.5" />
          <path d="M142 74 Q132 59 133 51 M145 73 Q145 55 151 49 M148 75 Q160 62 161 55" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M142 185 Q125 169 126 156 Q143 162 145 177" fill="#8FAF7D" stroke="#6C9471" strokeWidth="2" />
        </g>
      </svg>

      <svg
        viewBox="0 0 180 250"
        className="ak-kash-cluster ak-kash-cluster--right absolute -bottom-1 right-0 h-48 w-36 opacity-40 sm:h-60 sm:w-44 md:h-80 md:w-60"
      >
        <g className="ak-kash-sway-reverse" style={{ animationDelay: '-0.7s' }}>
          <path d="M40 250 C43 195 35 135 51 61" fill="none" stroke="#6C9471" strokeWidth="3" />
          <path d="M51 64 C36 57 31 44 38 37 C45 30 51 40 53 47 C59 32 70 37 69 47 C78 49 73 62 54 66Z" fill="#FFFDF7" stroke="#DCE8D9" strokeWidth="1.5" />
          <path d="M49 62 Q39 47 40 40 M52 62 Q51 43 57 38 M55 63 Q67 51 68 44" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M40 184 Q20 169 18 153 Q34 156 42 172 M42 211 Q59 191 74 191 Q66 207 43 219" fill="#8FAF7D" stroke="#6C9471" strokeWidth="2" />
        </g>
        <g className="ak-kash-sway" style={{ animationDelay: '-2s' }}>
          <path d="M91 250 C88 191 98 112 91 28" fill="none" stroke="#6C9471" strokeWidth="3" />
          <path d="M91 31 C74 24 69 12 77 6 C84 1 90 9 92 15 C100 2 111 8 109 18 C119 22 111 33 94 34Z" fill="#FFFDF7" stroke="#DCE8D9" strokeWidth="1.5" />
          <path d="M90 31 Q79 17 80 9 M93 31 Q92 12 98 7 M96 32 Q108 19 108 13" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M91 169 Q72 151 75 137 Q91 142 94 159 M93 211 Q111 191 128 194 Q117 209 94 219" fill="#8FAF7D" stroke="#6C9471" strokeWidth="2" />
        </g>
        <g className="ak-kash-sway-reverse" style={{ animationDelay: '-3.3s' }}>
          <path d="M145 250 C139 201 151 149 143 72" fill="none" stroke="#6C9471" strokeWidth="3" />
          <path d="M143 75 C128 68 124 55 131 48 C138 42 144 51 145 57 C153 43 164 49 162 59 C171 63 164 74 146 77Z" fill="#FFFDF7" stroke="#DCE8D9" strokeWidth="1.5" />
          <path d="M142 74 Q132 59 133 51 M145 73 Q145 55 151 49 M148 75 Q160 62 161 55" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M142 185 Q125 169 126 156 Q143 162 145 177" fill="#8FAF7D" stroke="#6C9471" strokeWidth="2" />
        </g>
      </svg>
    </div>
  );
}
