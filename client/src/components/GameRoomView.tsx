import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Crown, Home, LogOut, MessageCircle, Moon, Pencil, RotateCcw, Send, Settings, Sun, Timer, Volume2, VolumeX } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { soundEngine } from '../services/sound';
import type { ChatMessage, PublicRoomSnapshot, RoomPlayer, StrokeCommand, WordChoice } from '../types';
import { AlponaStrip } from './Alpona';
import { AankibukiLogo } from './AankibukiLogo';
import { AvatarSvg } from './AvatarSvg';
import { GameCanvas } from './GameCanvas';
import { Confetti, Trophy, categoryEmoji } from './Illustrations';
import { SettingsModal } from './Modals';

const REACTION_EMOJIS = ['🔥', '👏', '😂', '😮', '❤️', '🎨', '🐟', '🥟'] as const;
const CARD_TINTS = ['bg-[#FFE7C2]', 'bg-[#CFF1EA]', 'bg-[#E3DDFB]'] as const;

export interface FloatingReaction {
  id: string;
  emoji: string;
  nickname: string;
}

interface GameRoomViewProps {
  room: PublicRoomSnapshot;
  myPlayerId: string;
  secretWord: { word: string; alternatives: string[]; category: string; difficulty: string } | null;
  wordChoices: WordChoice[];
  chatMessages: ChatMessage[];
  floatingReactions: FloatingReaction[];
  podiumData: { podium: RoomPlayer[]; standings: RoomPlayer[]; winner: RoomPlayer | null } | null;
  onSelectWord: (wordId: string) => void;
  onEmitStroke: (stroke: StrokeCommand) => void;
  onUndoStroke: () => void;
  onClearCanvas: () => void;
  onSendGuessOrChat: (text: string) => void;
  onSendReaction: (emoji: string) => void;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
}

/** Word hint as letter tiles. Words are separated by 2+ spaces in the server hint string. */
function HintTiles({ hint, groups }: { hint: string; groups: number[] }) {
  if (hint === '?') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-nil px-4 py-1 font-display text-sm font-bold text-haldi shadow-sm">
        Hidden Mode · Letters concealed!
      </span>
    );
  }
  const words = hint.split(/\s{2,}/).filter(Boolean);
  return (
    <div className="flex flex-wrap items-end justify-center gap-x-5 gap-y-1" aria-label={`Hint: ${groups.join(' and ')} letters`}>
      {words.map((w, wi) => (
        <div key={wi} className="flex gap-1">
          {w.split(/\s/).filter(Boolean).map((ch, i) => (
            <span
              key={`${i}-${ch}`}
              className={`${ch === '_' || ch === '+' ? '' : 'ak-flip'} flex h-9 w-7 items-center justify-center font-display text-2xl font-extrabold uppercase sm:h-10 sm:w-8 ${
                ch === '+'
                  ? 'text-alta-deep'
                  : ch === '_'
                    ? 'border-b-[4px] border-ink/70 text-transparent'
                    : 'border-b-[4px] border-patra text-ink'
              }`}
            >
              {ch === '_' ? '·' : ch}
            </span>
          ))}
        </div>
      ))}
      {groups.length > 0 && <span className="pb-1 text-xs font-bold text-muted">({groups.join(', ')})</span>}
    </div>
  );
}

const DIFF_LABEL: Record<string, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

export function GameRoomView({
  room,
  myPlayerId,
  secretWord,
  wordChoices,
  chatMessages,
  floatingReactions,
  podiumData,
  onSelectWord,
  onEmitStroke,
  onUndoStroke,
  onClearCanvas,
  onSendGuessOrChat,
  onSendReaction,
  onPlayAgain,
  onLeaveRoom,
}: GameRoomViewProps) {
  const { dark, toggleDark } = useTheme();
  const [sfx, setSfx] = useState(soundEngine.isEnabled());
  const [showSettings, setShowSettings] = useState(false);
  const [input, setInput] = useState('');
  const chatRef = useRef<HTMLDivElement | null>(null);

  const me = room.players.find((p) => p.playerId === myPlayerId);
  const isHost = room.hostId === myPlayerId;
  const isDrawer = room.currentDrawerId === myPlayerId;
  const canDraw = isDrawer && room.status === 'drawing';
  const drawer = room.players.find((p) => p.playerId === room.currentDrawerId);
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const urgent = (room.status === 'drawing' || room.status === 'picking') && room.timeLeft <= 5 && room.timeLeft > 0;

  useEffect(() => {
    const el = chatRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chatMessages.length]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = input.trim();
    if (!t) return;
    onSendGuessOrChat(t);
    setInput('');
  };

  const inputDisabled = isDrawer && room.status === 'drawing';
  const placeholder = me?.isSpectator
    ? 'Spectators can chat'
    : isDrawer
      ? "You're drawing"
      : me?.hasGuessedThisTurn
        ? 'You got it! Chat away'
        : 'Type your guess…';

  /* ---------- in-canvas phase overlays (stays inside drawing box so players & chat stay visible) ---------- */
  let canvasOverlay: ReactNode = null;

  if (room.status === 'picking') {
    if (isDrawer && wordChoices.length > 0) {
      canvasOverlay = (
        <div className="scroll-thin absolute inset-0 z-10 flex flex-col items-center justify-start overflow-y-auto bg-nil/95 p-4 text-center text-white sm:justify-center sm:p-6">
          <div className="mb-2 flex w-full max-w-md items-center justify-between text-xs font-bold text-white/80 sm:text-sm">
            <span className="rounded-full bg-white/10 px-3 py-1">Your turn to draw</span>
            <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-display font-extrabold ${room.timeLeft <= 5 ? 'animate-pulse bg-alta text-white' : 'bg-haldi text-nil'}`}>
              <Timer className="h-3.5 w-3.5" /> {room.timeLeft}s
            </span>
          </div>
          <h2 className="font-display text-2xl font-extrabold sm:text-3xl">Choose a word!</h2>
          <p className="mb-3 text-xs font-semibold text-white/70 sm:mb-4 sm:text-sm">Pick one from the options below</p>
          <div className="flex w-full max-w-2xl flex-wrap justify-center gap-2.5 sm:gap-3">
            {wordChoices.map((w, i) => (
              <button
                key={w.wordId}
                type="button"
                onClick={() => onSelectWord(w.wordId)}
                style={{ animationDelay: `${i * 90}ms` }}
                className={`ak-deal flex min-w-[118px] flex-1 basis-[125px] max-w-[175px] flex-col items-center rounded-2xl px-2.5 py-3 text-nil shadow-lg ring-4 ring-transparent transition hover:-translate-y-1 hover:ring-haldi ${CARD_TINTS[i % 3]}`}
              >
                <span className="max-w-full font-display text-base font-extrabold leading-tight [overflow-wrap:anywhere] sm:text-lg">{w.word}</span>
                <span className="text-xs font-bold text-nil/70">{DIFF_LABEL[w.difficulty] ?? w.difficulty}</span>
                <span className="mt-2 text-3xl leading-none sm:text-4xl" aria-hidden="true">{categoryEmoji(w.category)}</span>
                <span className="mt-1.5 line-clamp-1 text-[11px] font-semibold text-nil/65">{w.category}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold sm:mt-4">
            🔒 Only you can see these words!
          </p>
        </div>
      );
    } else {
      canvasOverlay = (
        <div className="absolute inset-0 z-10 flex animate-rise flex-col items-center justify-center bg-white/92 p-4 text-center text-nil backdrop-blur-[2px]">
          {drawer && <AvatarSvg avatar={drawer.avatar} size={74} className="mb-3 ring-4 ring-haldi" />}
          <p className="font-display text-2xl font-extrabold">{drawer?.nickname ?? 'Someone'} is choosing a word</p>
          <p className="mt-1 text-sm font-semibold text-nil/65">Get ready to guess ({room.timeLeft}s)</p>
        </div>
      );
    }
  } else if (room.status === 'round_end') {
    const gained = [...room.players].filter((p) => !p.isSpectator).sort((a, b) => b.roundScore - a.roundScore);
    const win = (me?.roundScore ?? 0) > 0;
    const emoji = secretWord ? categoryEmoji(secretWord.category) : '🎨';
    canvasOverlay = (
      <div className="scroll-thin alpona-bg absolute inset-0 z-10 flex flex-col items-center justify-start overflow-y-auto p-3 text-center text-ink sm:justify-center sm:p-5">
        {win && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <Confetti />
          </div>
        )}
        <div className="relative z-10 w-full max-w-md space-y-2">
          <div className="ak-pop">
            <span className={`ribbon -rotate-2 px-6 py-0.5 text-2xl sm:text-3xl ${win ? '' : 'ribbon-navy'}`}>
              {win ? 'Correct!' : "Time's up!"}
            </span>
          </div>
          <p className="text-sm font-bold text-muted">The word was:</p>
          <div className="ak-pop" style={{ animationDelay: '180ms' }}>
            <span className="ribbon ribbon-gold -rotate-1 px-6 py-0.5 text-2xl sm:text-3xl">
              {room.lastRevealedWord || '—'}
            </span>
          </div>
          <div className="ak-bounce text-4xl sm:text-5xl" aria-hidden="true">{emoji}</div>
          <div className="panel mx-auto max-w-xs p-2.5 text-left">
            <p className="mb-1 font-display text-sm font-bold">Round Scores</p>
            <ul className="max-h-28 space-y-1 overflow-y-auto text-sm">
              {gained.map((p, gi) => (
                <li key={p.playerId} style={{ animationDelay: `${260 + gi * 70}ms` }} className="ak-slide flex items-center gap-2">
                  <AvatarSvg avatar={p.avatar} size={26} />
                  <span className="flex-1 truncate font-semibold">{p.nickname}</span>
                  <span className={`font-display text-base font-extrabold ${p.roundScore > 0 ? 'text-patra-deep' : 'text-muted'}`}>
                    +{p.roundScore}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className="inline-flex items-center gap-2 rounded-full bg-nil px-4 py-1.5 font-display text-sm font-bold text-white">
            Next round starting… <span className="text-haldi">{room.timeLeft}s</span>
          </p>
        </div>
      </div>
    );
  } else if (room.status === 'finished') {
    const podium = podiumData?.podium ?? ranked.slice(0, 3);
    const winner = podiumData?.winner ?? podium[0];
    const rest = (podiumData?.standings ?? ranked).slice(3);
    const slots = [
      { p: podium[1], rank: 2, h: 'h-20 sm:h-24', tone: 'bg-[#3D4F82] text-white' },
      { p: podium[0], rank: 1, h: 'h-28 sm:h-32', tone: 'bg-haldi text-nil' },
      { p: podium[2], rank: 3, h: 'h-16 sm:h-20', tone: 'bg-[#3D4F82] text-white' },
    ];
    canvasOverlay = (
      <div className="scroll-thin alpona-bg absolute inset-0 z-10 flex flex-col items-center justify-start overflow-y-auto p-3 text-center text-ink sm:justify-center sm:p-5">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <Confetti />
        </div>
        <div className="relative z-10 w-full max-w-md">
          <p className="-rotate-2 font-display text-lg font-extrabold sm:text-xl">And The Winner is…</p>
          <div className="ak-pop" style={{ animationDelay: '220ms' }}>
            <span className="ribbon -rotate-1 mt-1 px-6 py-0.5 text-2xl sm:text-4xl">
              {winner?.nickname ?? 'Nobody'}!
            </span>
          </div>
          <p lang="bn" className="mt-0.5 font-display text-sm font-bold text-alta-deep">অভিনন্দন! 🎉</p>
          <div className="relative mt-4 flex items-end justify-center gap-2">
            <Trophy className="ak-wiggle absolute left-0 -top-5 w-12 sm:w-16" />
            {slots.map(({ p, rank, h, tone }) =>
              p ? (
                <div key={rank} className="flex w-24 flex-col items-center sm:w-28">
                  {rank === 1 && <Crown className="ak-bounce mb-0.5 h-5 w-5 fill-haldi text-nil" />}
                  <AvatarSvg avatar={p.avatar} size={rank === 1 ? 58 : 46} className="ring-4 ring-white" />
                  <div
                    style={{ animationDelay: `${rank === 1 ? 420 : rank === 2 ? 220 : 0}ms` }}
                    className={`ak-grow mt-1 flex w-full flex-col items-center rounded-t-2xl px-1 pt-1.5 ${h} ${tone}`}
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/25 font-display text-xs font-extrabold">{rank}</span>
                    <span className="w-full truncate font-display text-xs font-bold sm:text-sm">{p.nickname}</span>
                    <span className="font-display text-base font-extrabold sm:text-lg">{p.score}</span>
                  </div>
                </div>
              ) : (
                <div key={rank} className="w-20 sm:w-28" />
              ),
            )}
          </div>
          {rest.length > 0 && (
            <ul className="panel mx-auto mt-2.5 max-h-20 max-w-xs space-y-1 overflow-y-auto p-2 text-left text-xs">
              {rest.map((p, i) => (
                <li key={p.playerId} className="flex justify-between px-2 font-semibold">
                  <span>{i + 4}. {p.nickname}</span>
                  <span className="font-display font-extrabold">{p.score}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex gap-2.5">
            {isHost ? (
              <button type="button" onClick={onPlayAgain} className="btn btn-navy flex-1 py-2.5 text-base">
                <RotateCcw className="h-4 w-4" /> Play Again
              </button>
            ) : (
              <p className="flex-1 self-center text-xs font-bold text-muted">Waiting for host…</p>
            )}
            <button type="button" onClick={onLeaveRoom} className="btn btn-outline flex-1 py-2.5 text-base">
              <Home className="h-4 w-4" /> Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- hint strip ---------- */
  let hintStrip: ReactNode;
  if (isDrawer && secretWord && room.status === 'drawing') {
    hintStrip = (
      <p className="text-center">
        <span className="text-sm font-bold text-muted">You are drawing: </span>
        <span className="font-display text-3xl font-extrabold">{secretWord.word}</span>
        <span className="ml-2 text-sm font-semibold text-muted">{secretWord.category}</span>
      </p>
    );
  } else if (room.status === 'drawing') {
    hintStrip = <HintTiles hint={room.wordHint} groups={room.wordLengthGroups} />;
  } else {
    hintStrip = <p className="text-center font-display text-lg font-bold text-muted">{room.status === 'picking' ? 'Waiting for a word…' : ' '}</p>;
  }

  return (
    <div className="alpona-bg min-h-[100dvh] pb-6 text-ink">
      <header className="sticky top-0 z-30 bg-nil text-white shadow-md">
        <div className="mx-auto flex max-w-[1300px] items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <div className="hidden sm:block">
            <AankibukiLogo compact darkBg />
          </div>
          <span className="flex items-center gap-1.5 sm:hidden">
            <Crown className="h-6 w-6 fill-haldi text-haldi" />
          </span>
          <span className="rounded-full bg-patra px-5 py-1.5 font-display text-lg font-extrabold">
            Round {room.currentRound}/{room.totalRounds}
          </span>
          <div className="flex items-center gap-1.5">
            <span
              role="timer"
              aria-label={`${room.timeLeft} seconds left`}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-display text-lg font-extrabold text-nil ${urgent ? 'ak-shake bg-alta text-white' : 'bg-haldi'}`}
            >
              <Timer className="h-5 w-5" /> {room.timeLeft}s
            </span>
            <button
              type="button"
              onClick={() => {
                setSfx(!sfx);
                soundEngine.setEnabled(!sfx);
              }}
              className="hidden h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 sm:flex"
              aria-label={sfx ? 'Mute sound' : 'Unmute sound'}
            >
              {sfx ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button type="button" onClick={toggleDark} className="hidden h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 sm:flex" aria-label="Toggle night mode">
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button type="button" onClick={() => setShowSettings(true)} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 sm:hidden" aria-label="Settings">
              <Settings className="h-4 w-4" />
            </button>
            <button type="button" onClick={onLeaveRoom} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Leave room" title="Leave room">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <AlponaStrip />
      </header>

      <main className="mx-auto grid max-w-[1300px] gap-4 px-3 pt-4 sm:px-5 lg:grid-cols-[250px_minmax(0,1fr)]">
        {/* Players */}
        <aside className="panel order-2 p-3 lg:order-1 lg:self-start">
          <h2 className="mb-2 px-1 font-display text-xl font-extrabold">Players</h2>
          <ol className="scroll-thin max-h-[40dvh] space-y-1 overflow-y-auto lg:max-h-[68dvh]">
            {ranked.map((p) => (
              <li
                key={p.playerId}
                className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 ${p.hasGuessedThisTurn ? 'bg-patra-soft text-nil' : p.playerId === myPlayerId ? 'bg-haldi/25' : ''} ${p.connected ? '' : 'opacity-45'}`}
              >
                <AvatarSvg avatar={p.avatar} size={36} />
                <span className="flex min-w-0 flex-1 items-center gap-1 font-display text-base font-bold">
                  <span className="truncate">{p.nickname}</span>
                  {p.playerId === room.currentDrawerId && room.status !== 'finished' && <Pencil className="ak-wiggle h-3.5 w-3.5 shrink-0 text-[#2F6FD6]" aria-label="Drawing" />}
                  {p.hasGuessedThisTurn && <Check className="h-4 w-4 shrink-0 text-patra-deep" aria-label="Guessed" />}
                </span>
                <span key={p.score} className="ak-pop font-display text-lg font-extrabold">{p.score}</span>
              </li>
            ))}
          </ol>
        </aside>

        {/* Canvas + chat */}
        <section className="order-1 min-w-0 space-y-3 lg:order-2">
          <div className="flex min-h-[2.5rem] items-center justify-center">{hintStrip}</div>
          <div className="relative">
            <GameCanvas canDraw={canDraw} strokes={room.canvasHistory} onEmitStroke={onEmitStroke} onUndo={onUndoStroke} onClear={onClearCanvas} overlay={canvasOverlay} />
            <div className="pointer-events-none absolute inset-x-0 top-1/3 z-20 h-40" aria-hidden="true">
              {floatingReactions.map((r) => {
                const left = 6 + (r.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0) % 70);
                return (
                  <div key={r.id} className="absolute bottom-0 flex animate-floatUp flex-col items-center" style={{ left: `${left}%` }}>
                    <span className="text-4xl drop-shadow">{r.emoji}</span>
                    <span className="rounded-full bg-nil/80 px-2 py-0.5 text-[10px] font-bold text-white">{r.nickname}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label="Send a reaction">
            {REACTION_EMOJIS.map((e) => (
              <button key={e} type="button" onClick={() => onSendReaction(e)} className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-xl ring-2 ring-line transition hover:-translate-y-0.5" aria-label={`React ${e}`}>
                {e}
              </button>
            ))}
          </div>

          <div className="grid gap-3 rounded-3xl bg-[#E4ECFB] p-3 dark:bg-surface md:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
            <div>
              <p className="mb-1.5 flex items-center gap-2 font-display text-lg font-bold">
                <MessageCircle className="h-5 w-5" /> Live Chat
              </p>
              <div ref={chatRef} className="scroll-thin h-36 space-y-1 overflow-y-auto pr-1 md:h-28" aria-live="polite">
                {chatMessages.length === 0 && <p className="text-sm font-semibold text-muted">Guesses and chat show up here.</p>}
                {chatMessages.slice(-120).map((m) =>
                  m.type === 'system' ? (
                    <p key={m.id} className="text-xs font-semibold italic text-muted">{m.text}</p>
                  ) : m.type === 'correct' ? (
                    <p key={m.id} className="ak-pop flex origin-left items-center gap-1.5 text-[15px] font-bold text-patra-deep dark:text-patra">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-patra text-white"><Check className="h-3.5 w-3.5" /></span>
                      {m.nickname} guessed correctly!
                    </p>
                  ) : m.type === 'guess_close' ? (
                    <p key={m.id} className="text-[15px]">
                      <span className="font-bold">{m.nickname}:</span> {m.text} <span className="font-bold text-haldi-deep">· so close!</span>
                    </p>
                  ) : (
                    <p key={m.id} className="text-[15px] leading-snug">
                      <span className="font-bold">{m.nickname}:</span> {m.text}
                    </p>
                  ),
                )}
              </div>
            </div>
            <form onSubmit={submit} className="flex items-end">
              <div className="flex w-full items-center gap-2 rounded-full bg-surface py-1.5 pl-4 pr-1.5 ring-2 ring-line focus-within:ring-haldi">
                <input
                  className="min-w-0 flex-1 bg-transparent py-1.5 text-base font-semibold outline-none placeholder:text-muted/70"
                  value={input}
                  maxLength={80}
                  disabled={inputDisabled}
                  placeholder={placeholder}
                  onChange={(e) => setInput(e.target.value)}
                  aria-label="Your guess"
                  autoComplete="off"
                />
                <button type="submit" disabled={inputDisabled || !input.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2F6FD6] text-white transition hover:bg-[#2860bd] disabled:opacity-50" aria-label="Send">
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </section>
      </main>

      <SettingsModal open={showSettings} onClose={() => setShowSettings(false)} />
    </div>
  );
}
