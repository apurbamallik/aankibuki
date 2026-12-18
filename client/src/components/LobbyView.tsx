import { useState, type ReactNode } from 'react';
import { ArrowLeft, Check, Clock, Copy, Eye, Gamepad2, Gauge, HelpCircle, Layers, Pencil, Plus, Repeat, Rocket, Settings, Share2, User, UserX } from 'lucide-react';
import yellowTaxiPng from '../assets/ui/yellow-taxi.png';
import type { GameMode, PlayerAvatar, PublicRoomSnapshot, RoomSettings } from '../types';
import { AvatarSvg } from './AvatarSvg';
import { AlponaStrip, KaashPhool, Mandala } from './Alpona';
import { ProfileModal, SettingsModal } from './Modals';

interface LobbyViewProps {
  room: PublicRoomSnapshot;
  myPlayerId: string;
  errorBanner: string | null;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onSetVisibility: (isPublic: boolean) => Promise<void>;
  onUpdateProfile: (nickname: string, avatar: PlayerAvatar) => void;
  onStartGame: () => void;
  onKickPlayer: (targetId: string) => void;
  onLeaveRoom: () => void;
}

function SettingRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <label className="lobby-setting flex min-w-0 flex-col items-stretch gap-1.5 rounded-xl bg-surface2 px-2.5 py-2 ring-1 ring-line">
      <span className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
        <span className="shrink-0 text-muted">{icon}</span>
        <span>{label}</span>
      </span>
      {children}
    </label>
  );
}

const selectCls = 'w-full min-w-0 rounded-lg border-2 border-line bg-surface px-2 py-1.5 text-sm font-bold text-ink outline-none focus:border-haldi disabled:opacity-100 disabled:cursor-default';

export function LobbyView({
  room,
  myPlayerId,
  errorBanner,
  onUpdateSettings,
  onSetVisibility,
  onUpdateProfile,
  onStartGame,
  onKickPlayer,
  onLeaveRoom,
}: LobbyViewProps) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [customDraft, setCustomDraft] = useState(room.settings.customWords.join(', '));
  const [visibilityPending, setVisibilityPending] = useState(false);

  const me = room.players.find((p) => p.playerId === myPlayerId);
  const isHost = room.hostId === myPlayerId;
  const active = room.players.filter((p) => !p.isSpectator && p.connected);
  const canStart = isHost && active.length >= 2;
  const s = room.settings;
  const emptySlots = Math.max(0, Math.min(2, s.maxPlayers - room.players.length));

  const inviteUrl = `${window.location.origin}/?room=${room.roomCode}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`Come draw with me on Aankibuki! ${inviteUrl}`)}`;

  const copy = async (text: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  const countWordLetters = (word: string) => [...word].filter((character) => /[\p{L}\p{N}]/u.test(character)).length;
  const customParsed = customDraft
    .split(/[\n,]+/)
    .map((w) => w.trim())
    .filter((word) => countWordLetters(word) >= 2 && countWordLetters(word) <= 42);
  const customTooLongCount = customDraft
    .split(/[\n,]+/)
    .filter((word) => countWordLetters(word.trim()) > 15).length;

  const applyCustom = () => {
    if (!isHost) return;
    onUpdateSettings({ customWords: [...new Set(customParsed)] });
  };

  return (
    <div className="alpona-bg relative min-h-[100dvh] overflow-hidden pb-6 text-ink">
      <div className="pointer-events-none absolute -right-32 -top-32 w-[420px] opacity-40">
        <Mandala className="w-full" />
      </div>
      <KaashPhool className="pointer-events-none absolute bottom-0 left-2 hidden w-24 sm:block" />
      <AlponaStrip className="relative z-20" />
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pt-2.5 sm:px-6">
        <button type="button" onClick={onLeaveRoom} className="flex items-center gap-2 font-display text-lg font-bold" aria-label="Leave room">
          <ArrowLeft className="h-5 w-5" /> Room Lobby
        </button>
        <button type="button" onClick={() => setShowSettings(true)} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-ink/10" aria-label="Sound and theme">
          <Settings className="h-5 w-5" />
        </button>
      </header>

      <main className="relative z-10 mx-auto grid max-w-5xl gap-3 px-4 pt-2.5 sm:px-6 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
        {room.isPublic && (
          <div role="status" className="rounded-2xl border border-line bg-surface px-4 py-3 text-center font-display text-sm font-extrabold text-ink md:col-span-2">
            Waiting for the host to start the public game
          </div>
        )}
        {errorBanner && (
          <div role="alert" className="rounded-2xl bg-alta-soft px-4 py-2 text-sm font-bold text-alta-deep md:col-span-2">
            {errorBanner}
          </div>
        )}

        <section className="panel relative flex flex-col items-center justify-center gap-2 overflow-hidden p-3.5 text-center animate-rise">
          <p className="font-display text-base font-bold text-muted">Room Code</p>
          <button type="button" onClick={() => void copy(room.roomCode, 'code')} className="flex items-center gap-2" aria-label={`Room code ${room.roomCode}. Copy`}>
            <span className="font-display text-4xl font-extrabold tracking-wider">{room.roomCode}</span>
            {copied === 'code' ? <Check className="h-4 w-4 text-patra" /> : <Copy className="h-4 w-4 text-muted" />}
          </button>
          <a href={whatsapp} target="_blank" rel="noreferrer" className="btn btn-green w-full py-2.5 text-base">
            <Share2 className="h-4 w-4" /> Share Link
          </a>
          <button type="button" onClick={() => void copy(inviteUrl, 'link')} className="text-xs font-bold text-muted underline-offset-4 hover:underline">
            {copied === 'link' ? 'Link copied!' : 'Copy invite link'}
          </button>
        </section>

        <section className="panel p-3.5 animate-rise" style={{ animationDelay: '60ms' }} aria-labelledby="players-h">
          <div className="mb-2 flex items-center justify-between">
            <h2 id="players-h" className="font-display text-lg font-bold">
              Players ({active.length}/{s.maxPlayers})
            </h2>
            <button type="button" onClick={() => setShowProfile(true)} className="btn btn-quiet h-8 px-2.5 text-xs">
              <Pencil className="h-3.5 w-3.5" /> Edit me
            </button>
          </div>
          <ul className="grid grid-cols-3 gap-x-2 gap-y-2 sm:grid-cols-4">
            {room.players.map((p, pi) => (
              <li key={p.playerId} style={{ animationDelay: `${pi * 70}ms` }} className={`ak-pop group relative flex flex-col items-center text-center ${p.connected ? '' : 'opacity-45'}`}>
                <AvatarSvg avatar={p.avatar} size={46} className={p.playerId === myPlayerId ? 'ring-[3px] ring-haldi' : 'ring-2 ring-line'} />
                <p className="mt-1 w-full truncate font-display text-sm font-bold leading-tight">{p.nickname}</p>
                <p className="text-xs font-bold">
                  {p.isSpectator ? (
                    <span className="inline-flex items-center gap-1 text-muted">
                      <Eye className="h-3 w-3" /> Watching
                    </span>
                  ) : !p.connected ? (
                    <span className="text-muted">Away</span>
                  ) : p.isHost ? (
                    <span className="text-muted">(Host)</span>
                  ) : (
                    <span className="text-muted">Player</span>
                  )}
                </p>
                {isHost && p.playerId !== myPlayerId && (
                  <button
                    type="button"
                    onClick={() => onKickPlayer(p.playerId)}
                    aria-label={`Remove ${p.nickname}`}
                    className="absolute -right-1 -top-1 hidden rounded-full bg-surface p-1 text-alta shadow ring-1 ring-line group-hover:block focus:block"
                  >
                    <UserX className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
            {Array.from({ length: emptySlots }).map((_, i) => (
              <li key={`e${i}`} className="flex flex-col items-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-muted/50 text-muted">
                  <Plus className="h-5 w-5" />
                </span>
              </li>
            ))}
          </ul>
        </section>

        <div className="md:col-span-2">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <img src={yellowTaxiPng} alt="" aria-hidden="true" className="ak-bob hidden h-12 w-auto shrink-0 object-contain sm:block" />
            <div className="flex-1">
              {isHost ? (
                <>
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={() => {
                      applyCustom();
                      onStartGame();
                    }}
                    className={`btn btn-gold w-full py-3 text-xl ${canStart ? 'ak-glow' : ''}`}
                  >
                    <Rocket className="h-5 w-5" /> Start Game
                  </button>
                  {!canStart && <p className="mt-1 text-center text-xs font-semibold text-muted">You need at least 2 players to start.</p>}
                </>
              ) : (
                <p className="text-center text-sm font-semibold text-muted">Waiting for the host to start the game.</p>
              )}
            </div>
          </div>
        </div>

        <section className="panel space-y-2 p-3 animate-rise md:col-span-2" style={{ animationDelay: '100ms' }} aria-labelledby="rules-h">
          <div className="flex items-center justify-between">
            <h2 id="rules-h" className="flex items-center gap-2 font-display text-lg font-bold">
              <Settings className="h-4 w-4" /> Game Settings
            </h2>
            {!isHost && <span className="text-xs font-bold text-muted">Only the host can change these</span>}
          </div>
          <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            <SettingRow icon={<Eye className="h-4 w-4" />} label="Room visibility">
              <select
                className={selectCls}
                disabled={!isHost || visibilityPending}
                value={room.isPublic ? 'public' : 'private'}
                onChange={(e) => {
                  const nextIsPublic = e.target.value === 'public';
                  setVisibilityPending(true);
                  void onSetVisibility(nextIsPublic).finally(() => setVisibilityPending(false));
                }}
              >
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>
              <span className="text-xs font-medium text-muted">
                {visibilityPending
                  ? 'Saving room visibility…'
                  : room.isPublic
                  ? 'Anyone can join through Play Public Adda.'
                  : 'Private by default. Switch to Public here before the game starts.'}
              </span>
            </SettingRow>
            <SettingRow icon={<User className="h-4 w-4" />} label="Players">
              <select
                className={selectCls}
                disabled={!isHost}
                value={s.maxPlayers}
                onChange={(e) => onUpdateSettings({ maxPlayers: Number(e.target.value) })}
              >
                {[2, 3, 4, 5, 6, 8, 10, 12, 16, 20].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </SettingRow>

            <SettingRow icon={<Clock className="h-4 w-4" />} label="Drawtime">
              <select
                className={selectCls}
                disabled={!isHost}
                value={s.drawTime}
                onChange={(e) => onUpdateSettings({ drawTime: Number(e.target.value) })}
              >
                {[90, 100, 120, 150, 180, 210, 240].map((n) => (
                  <option key={n} value={n}>{n}s</option>
                ))}
              </select>
            </SettingRow>

            <SettingRow icon={<Repeat className="h-4 w-4" />} label="Rounds">
              <select
                className={selectCls}
                disabled={!isHost}
                value={s.rounds}
                onChange={(e) => onUpdateSettings({ rounds: Number(e.target.value) })}
              >
                {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </SettingRow>

            <SettingRow icon={<Gamepad2 className="h-4 w-4" />} label="Mode">
              <select
                className={selectCls}
                disabled={!isHost}
                value={s.gameMode ?? 'normal'}
                onChange={(e) => onUpdateSettings({ gameMode: e.target.value as GameMode })}
              >
                <option value="normal">Normal</option>
                <option value="hidden">Hidden</option>
                <option value="combination">Combination</option>
              </select>
            </SettingRow>

            <SettingRow icon={<Layers className="h-4 w-4" />} label="Words">
              <select
                className={selectCls}
                disabled={!isHost}
                value={s.wordChoices}
                onChange={(e) => onUpdateSettings({ wordChoices: Number(e.target.value) })}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </SettingRow>

            <SettingRow icon={<HelpCircle className="h-4 w-4" />} label="Hints">
              <select
                className={selectCls}
                disabled={!isHost}
                value={s.hintCount ?? 2}
                onChange={(e) => onUpdateSettings({ hintCount: Number(e.target.value) })}
              >
                {[0, 1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </SettingRow>

            <SettingRow icon={<Gauge className="h-4 w-4" />} label="Difficulty">
              <select
                className={`${selectCls} capitalize`}
                disabled={!isHost}
                value={s.difficulty}
                onChange={(e) => onUpdateSettings({ difficulty: e.target.value as RoomSettings['difficulty'] })}
              >
                {['easy', 'medium', 'hard', 'mixed'].map((n) => (
                  <option key={n} value={n}>{n[0]!.toUpperCase() + n.slice(1)}</option>
                ))}
              </select>
            </SettingRow>
          </div>

          <div className="rounded-xl bg-surface2 px-3 py-2 ring-1 ring-line space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="custom" className="font-display text-sm font-bold text-ink">
                Custom words
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-ink/85">
                Use custom words only
                <input
                  type="checkbox"
                  disabled={!isHost}
                  className="h-3.5 w-3.5 rounded accent-nil"
                  checked={s.useCustomWordsOnly}
                  onChange={(e) => {
                    applyCustom();
                    onUpdateSettings({ useCustomWordsOnly: e.target.checked });
                  }}
                />
              </label>
            </div>
            <textarea
              id="custom"
              rows={1}
              disabled={!isHost}
              maxLength={20000}
              className="field !py-1.5 resize-y text-xs disabled:opacity-75"
              value={isHost ? customDraft : s.customWords.join(', ')}
              placeholder="Minimum of 10 words. Long words are Hard-only and rare in Mixed. Separate with commas."
              onChange={(e) => setCustomDraft(e.target.value)}
              onBlur={applyCustom}
            />
            {isHost && customTooLongCount > 0 && (
              <p className="text-[11px] font-bold text-alta-deep">
                {customTooLongCount} long word{customTooLongCount === 1 ? '' : 's'} will be Hard-only and rarely appear in Mixed.
              </p>
            )}
            {isHost && s.useCustomWordsOnly && customParsed.length < 10 && (
              <p className="text-[11px] font-bold text-alta-deep">
                Tip: Enter at least 10 comma-separated words ({customParsed.length}/10 added).
              </p>
            )}
          </div>
        </section>

      </main>

      <ProfileModal open={showProfile} nickname={me?.nickname ?? ''} avatar={me?.avatar ?? room.players[0]!.avatar} onSave={onUpdateProfile} onClose={() => setShowProfile(false)} />
      <SettingsModal open={showSettings} onClose={() => setShowSettings(false)} />
    </div>
  );
}
