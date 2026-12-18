import { ChevronLeft, ChevronRight, Shuffle } from 'lucide-react';
import type { PlayerAvatar } from '../types';
import { AVATAR_ACCESSORIES, AVATAR_BG_COLORS, AVATAR_PRESETS, AvatarSvg } from './AvatarSvg';

interface AvatarPickerProps {
  avatar: PlayerAvatar;
  onChange: (next: PlayerAvatar) => void;
  fullMode?: boolean;
}

export function randomAvatar(): PlayerAvatar {
  const preset = AVATAR_PRESETS[Math.floor(Math.random() * AVATAR_PRESETS.length)]?.id ?? 'tiger';
  const acc = AVATAR_ACCESSORIES[Math.floor(Math.random() * AVATAR_ACCESSORIES.length)] ?? 'none';
  return { presetId: preset, bgColor: '#F6544B', accentColor: '#14213D', accessory: acc };
}

const RANDOM_ALIASES = [
  'Addabaj', 'FuchkaBoss', 'IlishLover', 'Rosogolla', 'HowrahKing', 'BaulStar',
  'MishtiDoi', 'Jhalmuri', 'Dhunuchi', 'TramRider', 'FeludaFan', 'Kalighat',
] as const;

export function generateRandomNickname(): string {
  const base = RANDOM_ALIASES[Math.floor(Math.random() * RANDOM_ALIASES.length)] ?? 'Addabaj';
  return `${base}${Math.floor(10 + Math.random() * 89)}`;
}

const ACCESSORY_LABEL: Record<string, string> = {
  none: 'Plain',
  tilak: 'Tilak',
  glasses: 'Glasses',
  crown: 'Crown',
  flower: 'Flower',
};

export function AvatarPicker({ avatar, onChange, fullMode = false }: AvatarPickerProps) {
  const idx = AVATAR_PRESETS.findIndex((p) => p.id === avatar.presetId);
  const activeIdx = idx >= 0 ? idx : 2;
  const activePreset = AVATAR_PRESETS[activeIdx]!;

  const step = (d: number) => {
    const next = AVATAR_PRESETS[(activeIdx + d + AVATAR_PRESETS.length) % AVATAR_PRESETS.length];
    if (next) onChange({ ...avatar, presetId: next.id });
  };

  // Five visible circles centered on active selection (loops smoothly over all 8 new + classic avatars)
  const window5 = Array.from(
    { length: 5 },
    (_, i) => AVATAR_PRESETS[(activeIdx + i - 2 + AVATAR_PRESETS.length * 2) % AVATAR_PRESETS.length]!,
  );

  return (
    <div className="space-y-3">
      {!fullMode ? (
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center justify-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous avatar"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink/75 transition hover:bg-ink/10 hover:text-ink active:scale-95"
            >
              <ChevronLeft className="h-5 w-5 stroke-[2.5]" />
            </button>

            <div className="flex items-center justify-center gap-2 sm:gap-2.5">
              {window5.map((p, i) => {
                const isSelected = i === 2;
                return (
                  <button
                    key={`${p.id}-${i}`}
                    type="button"
                    onClick={() => onChange({ ...avatar, presetId: p.id })}
                    aria-label={p.label}
                    aria-pressed={isSelected}
                    title={p.label}
                    className={`relative flex shrink-0 items-center justify-center rounded-full p-0 transition-all duration-200 ease-out focus-visible:outline-none ${
                      isSelected
                        ? 'h-[62px] w-[62px] scale-105 border-[3px] border-white ring-2 ring-[#14213D] shadow-[0_6px_14px_rgba(20,33,61,0.18)] dark:border-[#182646] dark:ring-haldi'
                        : 'h-11 w-11 border-0 opacity-90 hover:scale-105 hover:opacity-100'
                    }`}
                  >
                    <AvatarSvg
                      avatar={{ ...avatar, presetId: p.id }}
                      size={isSelected ? 54 : 44}
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next avatar"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink/75 transition hover:bg-ink/10 hover:text-ink active:scale-95"
            >
              <ChevronRight className="h-5 w-5 stroke-[2.5]" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {AVATAR_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-label={`Select ${p.label}`}
                onClick={() => onChange({ ...avatar, presetId: p.id })}
                className={`h-1.5 rounded-full transition-all ${
                  p.id === activePreset.id ? 'w-4 bg-[#14213D] dark:bg-haldi' : 'w-1.5 bg-ink/25 hover:bg-ink/45'
                }`}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-bold text-muted">Choose character ({AVATAR_PRESETS.length})</p>
            <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-4">
              {AVATAR_PRESETS.map((p) => {
                const isSelected = p.id === activePreset.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChange({ ...avatar, presetId: p.id })}
                    aria-label={p.label}
                    aria-pressed={isSelected}
                    className={`flex flex-col items-center gap-1 rounded-2xl border p-2 transition ${
                      isSelected
                        ? 'border-[#14213D] bg-haldi/20 ring-2 ring-[#14213D]/30 dark:border-haldi'
                        : 'border-line bg-surface2 hover:border-ink/40'
                    }`}
                  >
                    <AvatarSvg avatar={{ ...avatar, presetId: p.id }} size={48} />
                    <span className="text-[11px] font-bold text-ink">{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-bold text-muted">Background</p>
            <div className="flex flex-wrap gap-2">
              {AVATAR_BG_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChange({ ...avatar, bgColor: c })}
                  aria-label={`Background ${c}`}
                  aria-pressed={avatar.bgColor === c}
                  className={`h-8 w-8 rounded-full ring-1 ring-black/10 transition ${
                    avatar.bgColor === c ? 'scale-110 ring-2 ring-ink ring-offset-2 ring-offset-surface' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-bold text-muted">Accessory</p>
            <div className="flex flex-wrap gap-2">
              {AVATAR_ACCESSORIES.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => onChange({ ...avatar, accessory: a })}
                  aria-pressed={avatar.accessory === a}
                  className={`rounded-xl px-3 py-1.5 text-sm font-bold transition ${
                    avatar.accessory === a ? 'bg-haldi text-nil' : 'bg-surface2 ring-1 ring-line hover:ring-muted'
                  }`}
                >
                  {ACCESSORY_LABEL[a] ?? a}
                </button>
              ))}
            </div>
          </div>

          <button type="button" onClick={() => onChange(randomAvatar())} className="btn btn-quiet w-full py-2.5 text-sm">
            <Shuffle className="h-4 w-4" /> Surprise me
          </button>
        </div>
      )}
    </div>
  );
}
