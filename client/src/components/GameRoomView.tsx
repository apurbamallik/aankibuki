import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Crown, Globe, Heart, Home, LogOut, Pencil, RotateCcw, Send, Settings, ThumbsDown, ThumbsUp, Timer } from 'lucide-react';
import type { ChatMessage, PublicRoomSnapshot, RoomPlayer, StrokeCommand, WordChoice } from '../types';
import { useGamePreferences } from '../utils/gameSettings';
import { AlponaStrip } from './Alpona';
import { AvatarSvg } from './AvatarSvg';
import { GameCanvas } from './GameCanvas';
import { KolkataRoadScene } from './KolkataRoadScene';
import { Confetti, Trophy, categoryEmoji } from './Illustrations';
import { SettingsModal } from './Modals';

const CARD_TINTS = ['bg-[#FFE7C2]', 'bg-[#CFF1EA]', 'bg-[#E3DDFB]'] as const;

export interface FloatingReaction {
  id: string;
  emoji: string;
  nickname: string;
}

function MessageBubble({
  message,
  player,
  myPlayerId,
}: {
  message: ChatMessage;
  player?: RoomPlayer;
  myPlayerId: string;
}) {
  const isLike = message.type === 'like';
  const isDislike = message.type === 'dislike';
  const isCorrect = message.type === 'correct';
  const isClose = message.type === 'guess_close';
  const text = isLike
    ? message.targetPlayerId === myPlayerId ? 'liked your drawing' : 'liked the drawing'
    : isDislike
      ? message.targetPlayerId === myPlayerId ? 'disliked your drawing' : 'disliked the drawing'
      : message.text.startsWith(`${message.nickname} `) && isCorrect
        ? message.text.slice(message.nickname.length + 1)
        : message.text;
  return (
    <div className="flex w-full min-w-0 items-end gap-1.5">
      <div className="relative shrink-0">
        {player ? <AvatarSvg avatar={player.avatar} size={30} /> : (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface2 text-xs font-bold text-muted">{message.nickname.charAt(0).toUpperCase()}</span>
        )}
        {isLike && <span className="absolute -bottom-1 -right-1 rounded-full bg-patra p-0.5 text-white"><ThumbsUp className="h-3 w-3" /></span>}
        {isDislike && <span className="absolute -bottom-1 -right-1 rounded-full bg-alta p-0.5 text-white"><ThumbsDown className="h-3 w-3" /></span>}
        {isCorrect && <span className="absolute -bottom-1 -right-1 rounded-full bg-patra p-0.5 text-white"><Check className="h-3 w-3" /></span>}
      </div>
      <div className={`min-w-0 rounded-2xl rounded-bl-sm px-2.5 py-1.5 text-xs leading-snug shadow-sm ${
        isLike || isCorrect ? 'bg-[#DDF5E5] text-[#205B39] dark:bg-[#244C39] dark:text-[#C4F3D3]'
          : isDislike ? 'bg-[#FCE3E3] text-[#7B2929] dark:bg-[#522D34] dark:text-[#FFD4D4]'
          : isClose ? 'bg-[#FFF0BD] text-[#795014] dark:bg-[#514323] dark:text-[#FFE4A1]'
            : 'bg-surface2 text-ink'
      }`}>
        <span className="block truncate font-extrabold text-[11px]">{message.nickname}</span>
        <span className="break-words font-semibold">{text}</span>
      </div>
    </div>
  );
}

function PlayerChatBubble({
  text,
  messageId,
  durationMs,
  playerId,
}: {
  text: string;
  messageId: string;
  durationMs: number;
  playerId: string;
}) {
  const [visible, setVisible] = useState(true);
  const [position, setPosition] = useState<{ left: number; top: number; side: 'right' | 'left' } | null>(null);

  useEffect(() => {
    setVisible(true);
    const timeout = window.setTimeout(() => setVisible(false), durationMs);
    return () => window.clearTimeout(timeout);
  }, [durationMs, messageId]);

  useEffect(() => {
    const updatePosition = () => {
      const avatar = [...document.querySelectorAll<HTMLElement>('[data-player-avatar]')]
        .find((element) => element.dataset.playerAvatar === playerId && element.getClientRects().length > 0);
      if (!avatar) return;
      const rect = avatar.getBoundingClientRect();
      const maxBubbleWidth = Math.min(220, Math.max(40, text.length * 7 + 16), window.innerWidth - 16);
      const rightLeft = rect.right + 8;
      const side = rightLeft + maxBubbleWidth <= window.innerWidth ? 'right' : 'left';
      const left = side === 'right' ? rightLeft : Math.max(8, rect.left - maxBubbleWidth - 8);
      const top = Math.max(8, Math.min(window.innerHeight - 40, rect.top + rect.height / 2 - 14));
      setPosition((current) => current?.left === left && current.top === top && current.side === side ? current : { left, top, side });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [playerId]);

  if (!visible || !position) return null;
  return createPortal(
    <span
      style={{ position: 'fixed', left: position.left, top: position.top, maxWidth: Math.min(220, Math.max(40, text.length * 7 + 16), window.innerWidth - 16), whiteSpace: 'nowrap' }}
      className={`player-chat-bubble z-[100] truncate rounded-md border border-line/60 bg-[#E5E5E5] px-2 py-1 text-[11px] font-semibold leading-tight text-ink ${position.side === 'right' ? "before:absolute before:-left-1 before:border-b before:border-l" : "before:absolute before:-right-1 before:border-r before:border-t"} before:top-1/2 before:h-2 before:w-2 before:-translate-y-1/2 before:rotate-45 before:border-line/60 before:bg-[#E5E5E5] before:content-['']`}
      aria-label={`Player said: ${text}`}
    >
      {text}
    </span>,
    document.body,
  );
}

interface GameRoomViewProps {
  room: PublicRoomSnapshot;
  myPlayerId: string;
  secretWord: { word: string; alternatives: string[]; category: string; difficulty: string } | null;
  wordChoices: WordChoice[];
  chatMessages: ChatMessage[];
  floatingReactions: FloatingReaction[];
  drawingLikeState: { drawingId: string; totalLikes: number; totalDislikes: number; liked: boolean; disliked: boolean; reacted: boolean } | null;
  podiumData: { podium: RoomPlayer[]; standings: RoomPlayer[]; winner: RoomPlayer | null } | null;
  onSetVisibility: (isPublic: boolean) => Promise<void>;
  onSelectWord: (wordId: string) => void;
  onEmitStroke: (stroke: StrokeCommand) => void;
  onUndoStroke: () => void;
  onClearCanvas: () => void;
  onSendGuessOrChat: (text: string, onResult: (ok: boolean) => void) => void;
  onLikeDrawing: (liked: boolean, onResult: (ok: boolean, error?: string) => void) => void;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
}

/** Compact header word blanks matching Skribbl header bar with superscript word lengths. */
function HeaderHintStrip({
  label,
  hint,
  groups,
  wordText,
}: {
  label: string;
  hint: string;
  groups: number[];
  wordText?: string | null;
}) {
  if (wordText) {
    return (
      <div className="flex flex-col items-center leading-tight">
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-white/70">
          {label}
        </span>
        <span className="max-w-full break-words font-display text-lg font-extrabold tracking-wide text-haldi sm:text-2xl">
          {wordText}
        </span>
      </div>
    );
  }

  if (hint === '?') {
    return (
      <div className="flex flex-col items-center leading-tight">
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-white/70">
          HIDDEN MODE
        </span>
        <span className="font-display text-base font-extrabold text-haldi sm:text-xl">? ? ?</span>
      </div>
    );
  }

  const words = hint.split(/\s{2,}/).filter(Boolean);
  return (
    <div
      className="flex flex-col items-center leading-tight"
      aria-label={`Hint: ${groups.join(' and ')} letters`}
    >
      <span className="text-[10px] font-extrabold uppercase tracking-widest text-white/70">
        {label}
      </span>
      <div className="mt-0.5 flex max-w-full flex-wrap items-end justify-center gap-x-4 gap-y-2">
        {words.map((w, wi) => (
          <span key={wi} className="inline-flex max-w-full flex-col items-center gap-0.5">
            {groups[wi] != null && <span className="hint-length text-[11px] font-extrabold text-haldi sm:text-xs" aria-hidden="true">{groups[wi]}</span>}
            <span className="inline-flex max-w-full flex-wrap items-baseline justify-center gap-0.5 font-mono text-base font-extrabold sm:text-xl">
            {w.split(/\s/).filter(Boolean).map((ch, i) => (
              <span
                key={`${i}-${ch}`}
                className={
                  ch === '_'
                    ? 'inline-block min-w-[0.65em] border-b-[2.5px] border-white text-center text-transparent'
                    : ch === '+'
                      ? 'px-0.5 text-haldi'
                      : 'inline-block min-w-[0.65em] border-b-[2.5px] border-patra text-center text-white'
                }
              >
                {ch === '_' ? '·' : ch}
              </span>
            ))}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function GameRoomView({
  room,
  myPlayerId,
  secretWord,
  wordChoices,
  chatMessages,
  floatingReactions,
  drawingLikeState,
  podiumData,
  onSetVisibility,
  onSelectWord,
  onEmitStroke,
  onUndoStroke,
  onClearCanvas,
  onSendGuessOrChat,
  onLikeDrawing,
  onPlayAgain,
  onLeaveRoom,
}: GameRoomViewProps) {
  const [prefs] = useGamePreferences();
  const [showSettings, setShowSettings] = useState(false);
  const [visibilityPending, setVisibilityPending] = useState(false);
  const [visibilityError, setVisibilityError] = useState('');
  const [input, setInput] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [sendError, setSendError] = useState('');
  const [reactionPending, setReactionPending] = useState(false);
  const [reactionError, setReactionError] = useState('');
  const [mobileTyping, setMobileTyping] = useState(false);
  const [guessComposerTop, setGuessComposerTop] = useState(0);
  const [showBoardMessages, setShowBoardMessages] = useState(false);
  const [showCorrectGuessConfetti, setShowCorrectGuessConfetti] = useState(false);
  const desktopChatRef = useRef<HTMLDivElement | null>(null);
  const mobileChatRef = useRef<HTMLDivElement | null>(null);
  const chatStickToBottomRef = useRef(true);
  const mobileGuessFormRef = useRef<HTMLDivElement | null>(null);

  const me = room.players.find((p) => p.playerId === myPlayerId);
  const isHost = room.hostId === myPlayerId;
  const isDrawer = room.currentDrawerId === myPlayerId;
  const canDraw = isDrawer && room.status === 'drawing';
  const drawer = room.players.find((p) => p.playerId === room.currentDrawerId);
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const urgent = (room.status === 'drawing' || room.status === 'picking') && room.timeLeft <= 5 && room.timeLeft > 0;

  useEffect(() => {
    if (room.status !== 'drawing' || !me?.hasGuessedThisTurn) {
      setShowCorrectGuessConfetti(false);
      return;
    }

    setShowCorrectGuessConfetti(true);
    const timer = window.setTimeout(() => setShowCorrectGuessConfetti(false), 2_500);
    return () => window.clearTimeout(timer);
  }, [me?.hasGuessedThisTurn, room.currentRound, room.status]);
  const setDrawingLike = (liked: boolean) => {
    if (reactionPending) return;
    setReactionPending(true);
    setReactionError('');
    const finishRating = (ok: boolean, error?: string) => {
      setReactionPending(false);
      if (!ok) setReactionError(error || 'Like could not be saved. Tap to retry.');
    };
    onLikeDrawing(liked, finishRating);
  };

  const toggleVisibility = async () => {
    if (!isHost || visibilityPending) return;
    setVisibilityPending(true);
    setVisibilityError('');
    try {
      await onSetVisibility(!room.isPublic);
    } catch (error) {
      setVisibilityError(error instanceof Error ? error.message : 'Could not update room visibility.');
    } finally {
      setVisibilityPending(false);
    }
  };

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      for (const chat of [desktopChatRef.current, mobileChatRef.current]) {
        if (chat && chatStickToBottomRef.current) chat.scrollTop = chat.scrollHeight;
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [chatMessages.length]);

  const updateChatStickPosition = (event: React.UIEvent<HTMLDivElement>) => {
    const chat = event.currentTarget;
    chatStickToBottomRef.current = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 48;
  };

  useEffect(() => {
    if (!chatMessages.length) return;
    setShowBoardMessages(true);
    const timer = window.setTimeout(() => setShowBoardMessages(false), 4500);
    return () => window.clearTimeout(timer);
  }, [chatMessages.length]);

  useEffect(() => {
    if (!mobileTyping) return;
    const visual = window.visualViewport;
    const positionComposer = () => {
      const visibleHeight = visual?.height ?? window.innerHeight;
      const visibleTop = visual?.offsetTop ?? 0;
      const composer = mobileGuessFormRef.current;
      if (composer) {
        setGuessComposerTop(Math.max(0, visibleTop + visibleHeight - composer.offsetHeight));
      }
    };
    const updateViewport = () => {
      window.requestAnimationFrame(positionComposer);
    };
    updateViewport();
    visual?.addEventListener('resize', updateViewport);
    visual?.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);
    const composerObserver = mobileGuessFormRef.current && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(positionComposer)
      : null;
    if (composerObserver && mobileGuessFormRef.current) composerObserver.observe(mobileGuessFormRef.current);
    return () => {
      visual?.removeEventListener('resize', updateViewport);
      visual?.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
      composerObserver?.disconnect();
    };
  }, [mobileTyping]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = input.trim();
    if (!t || sendingMessage) return;
    setSendingMessage(true);
    setSendError('');
    onSendGuessOrChat(t, (ok) => {
      setSendingMessage(false);
      if (ok) {
        setInput((current) => current === t ? '' : current);
      } else {
        setSendError('Message not sent. Check your connection and try again.');
      }
    });
  };

  const countGuessCharacters = (value: string) => [...value].filter((character) => !/[\s{}]/u.test(character)).length;
  const guessCharacterCount = countGuessCharacters(input);
  const placeholder = me?.isSpectator
    ? 'Spectators can chat…'
    : isDrawer
      ? 'Chat while drawing…'
      : me?.hasGuessedThisTurn
        ? 'You got it! Chat here…'
        : 'Type your guess here…';

  /* ---------- in-canvas overlays (stays strictly inside drawing area) ---------- */
  let canvasOverlay: ReactNode = null;

  if (room.status === 'picking') {
    if (isDrawer && wordChoices.length > 0) {
      canvasOverlay = (
        <div className="scroll-thin absolute inset-0 z-10 flex flex-col items-center justify-start overflow-y-auto bg-nil/95 p-4 text-center text-white sm:justify-center sm:p-6">
          <div className="mb-2 flex w-full max-w-md items-center justify-between text-xs font-bold text-white/80 sm:text-sm">
            <span className="rounded-full bg-white/10 px-3 py-1">Choose a word</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-display font-extrabold ${
                room.timeLeft <= 5 ? 'animate-pulse bg-alta text-white' : 'bg-haldi text-nil'
              }`}
            >
              <Timer className="h-3.5 w-3.5" /> {room.timeLeft}s
            </span>
          </div>
          <h2 className="font-display text-2xl font-extrabold sm:text-3xl">Choose a word!</h2>
          <p className="mb-4 text-xs font-semibold text-white/70 sm:text-sm">Pick one word to draw</p>
          <div className="flex w-full max-w-2xl flex-wrap justify-center gap-2.5 sm:gap-3">
            {wordChoices.map((w, i) => (
              <button
                key={w.wordId}
                type="button"
                onClick={() => onSelectWord(w.wordId)}
                style={{ animationDelay: `${i * 75}ms` }}
                className={`ak-deal flex min-w-[122px] flex-1 basis-[130px] max-w-[180px] items-center justify-center rounded-2xl px-3.5 py-4 text-nil shadow-lg ring-4 ring-transparent transition hover:-translate-y-1 hover:ring-haldi ${CARD_TINTS[i % 3]}`}
              >
                <span className="max-w-full font-display text-lg font-extrabold leading-tight [overflow-wrap:anywhere] sm:text-xl">
                  {w.word}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold">
            🔒 Only you can see these words!
          </p>
        </div>
      );
    } else {
      canvasOverlay = (
        <div className="absolute inset-0 z-10 flex animate-rise flex-col items-center justify-center bg-white/92 p-4 text-center text-nil backdrop-blur-[2px]">
          {drawer && <AvatarSvg avatar={drawer.avatar} size={68} className="mb-2.5 ring-4 ring-haldi" />}
          <p className="font-display text-xl font-extrabold sm:text-2xl">
            {drawer?.nickname ?? 'Someone'} is choosing a word!
          </p>
          <p className="mt-1 text-xs font-bold text-nil/65 sm:text-sm">
            Get ready to guess ({room.timeLeft}s)
          </p>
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
          <p className="text-xs font-bold text-muted sm:text-sm">The word was:</p>
          <div className="ak-pop" style={{ animationDelay: '160ms' }}>
            <span className="ribbon ribbon-gold -rotate-1 px-6 py-0.5 text-2xl sm:text-3xl">
              {room.lastRevealedWord || '—'}
            </span>
          </div>
          <div className="ak-bounce text-4xl sm:text-5xl" aria-hidden="true">{emoji}</div>
          <div className="panel mx-auto max-w-xs p-2.5 text-left">
            <p className="mb-1 font-display text-sm font-bold">Round Scores</p>
            <ul className="max-h-28 space-y-1 overflow-y-auto text-sm">
              {gained.map((p, gi) => (
                <li key={p.playerId} style={{ animationDelay: `${220 + gi * 65}ms` }} className="ak-slide flex items-center gap-2">
                  <AvatarSvg avatar={p.avatar} size={24} />
                  <span className="flex-1 truncate font-semibold">{p.nickname}</span>
                  <span className={`font-display text-sm font-extrabold ${p.roundScore > 0 ? 'text-patra-deep' : 'text-muted'}`}>
                    +{p.roundScore}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className="inline-flex items-center gap-2 rounded-full bg-nil px-4 py-1.5 font-display text-xs font-bold text-white sm:text-sm">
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
      { p: podium[0], rank: 1, h: 'h-24 sm:h-32', tone: 'bg-haldi text-nil' },
      { p: podium[2], rank: 3, h: 'h-16 sm:h-20', tone: 'bg-[#3D4F82] text-white' },
    ];
    canvasOverlay = (
      <div className="scroll-thin alpona-bg absolute inset-0 z-10 flex flex-col items-center justify-start overflow-y-auto p-3 text-center text-ink sm:justify-center sm:p-5">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <Confetti />
        </div>
        <div className="relative z-10 w-full max-w-md">
          <p className="-rotate-2 font-display text-base font-extrabold sm:text-xl">And The Winner is…</p>
          <div className="ak-pop" style={{ animationDelay: '180ms' }}>
            <span className="ribbon -rotate-1 mt-1 px-6 py-0.5 text-2xl sm:text-4xl">
              {winner?.nickname ?? 'Nobody'}!
            </span>
          </div>
          <p lang="bn" className="mt-0.5 font-display text-sm font-bold text-alta-deep">অভিনন্দন! 🎉</p>
          <div className="relative mt-3 flex items-end justify-center gap-2">
            <Trophy className="ak-wiggle absolute left-0 -top-4 w-12 sm:w-16" />
            {slots.map(({ p, rank, h, tone }) =>
              p ? (
                <div key={rank} className="flex w-20 flex-col items-center sm:w-28">
                  {rank === 1 && <Crown className="ak-bounce mb-0.5 h-5 w-5 fill-haldi text-nil" />}
                  <AvatarSvg avatar={p.avatar} size={rank === 1 ? 54 : 42} className="ring-2 ring-white" />
                  <div
                    style={{ animationDelay: `${rank === 1 ? 360 : rank === 2 ? 180 : 0}ms` }}
                    className={`ak-grow mt-1 flex w-full flex-col items-center rounded-t-2xl px-1 pt-1 ${h} ${tone}`}
                  >
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/25 font-display text-xs font-extrabold">{rank}</span>
                    <span className="w-full truncate font-display text-[11px] font-bold sm:text-sm">{p.nickname}</span>
                    <span className="font-display text-sm font-extrabold sm:text-lg">{p.score}</span>
                  </div>
                </div>
              ) : (
                <div key={rank} className="w-16 sm:w-28" />
              ),
            )}
          </div>
          {rest.length > 0 && (
            <ul className="panel mx-auto mt-2 max-h-20 max-w-xs space-y-1 overflow-y-auto p-2 text-left text-xs">
              {rest.map((p, i) => (
                <li key={p.playerId} className="flex justify-between px-2 font-semibold">
                  <span>{i + 4}. {p.nickname}</span>
                  <span className="font-display font-extrabold">{p.score}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex gap-2">
            {isHost ? (
              <button type="button" onClick={onPlayAgain} className="btn btn-navy flex-1 py-2.5 text-sm sm:text-base">
                <RotateCcw className="h-4 w-4" /> Play Again
              </button>
            ) : (
              <p className="flex-1 self-center text-xs font-bold text-muted">Waiting for host…</p>
            )}
            <button type="button" onClick={onLeaveRoom} className="btn btn-outline flex-1 py-2.5 text-sm sm:text-base">
              <Home className="h-4 w-4" /> Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const recentMsgs = chatMessages.slice(-120);

  const renderPlayersList = (compact = false) => (
    <ol className={`scroll-thin space-y-1 overflow-y-auto ${compact ? 'max-h-[34dvh]' : 'max-h-[70dvh]'}`}>
      {ranked.map((p, idx) => {
        const isMe = p.playerId === myPlayerId;
        const isDrawingNow = p.playerId === room.currentDrawerId && (room.status === 'drawing' || room.status === 'picking');
        const latestPlayerMessage = [...recentMsgs].reverse().find(
          (message) => message.playerId === p.playerId && ['chat', 'guess_close', 'like', 'dislike'].includes(message.type),
        );
        const bubbleText = latestPlayerMessage?.type === 'like'
          ? '👍'
          : latestPlayerMessage?.type === 'dislike'
            ? '👎'
            : latestPlayerMessage?.text;
        const rowCls = p.hasGuessedThisTurn
          ? 'bg-patra/10 text-ink'
          : idx % 2 === 0
            ? 'bg-surface2'
            : 'bg-surface';
        return (
          <li
            key={p.playerId}
            className={`flex flex-col gap-1 rounded-xl border border-line/70 px-2 py-1.5 ${rowCls} ${p.connected ? '' : 'opacity-45'}`}
          >
            <div className="flex min-w-0 items-center justify-between gap-1.5">
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <span className="w-5 shrink-0 font-display text-xs font-extrabold text-muted">#{idx + 1}</span>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className={`truncate text-xs font-extrabold sm:text-sm ${isMe && !p.hasGuessedThisTurn ? 'text-[#2563EB] dark:text-haldi' : ''}`}>
                    {p.nickname}{isMe ? ' (You)' : ''}
                  </p>
                  <p className="text-[11px] font-bold opacity-80">{p.score} points</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {p.playerId === room.currentDrawerId && room.status !== 'finished' && (
                  <Pencil className="ak-wiggle h-3.5 w-3.5 text-[#14213D]" aria-label="Drawing" />
                )}
                {p.hasGuessedThisTurn && (
                  <Check className="h-3.5 w-3.5 text-[#0D5B1C]" aria-label="Guessed" />
                )}
                <span
                  data-player-avatar={p.playerId}
                  className={`relative inline-flex shrink-0 rounded-full ${isDrawingNow ? 'ring-2 ring-[#EAB308] ring-offset-1 ring-offset-surface' : p.hasGuessedThisTurn ? 'ring-2 ring-[#16A34A] ring-offset-1 ring-offset-surface' : ''}`}
                  title={isDrawingNow ? 'Drawing now' : p.hasGuessedThisTurn ? 'Guessed correctly' : undefined}
                >
                  {idx === 0 && p.score > 0 && (
                    <Crown className="absolute -top-2 left-1/2 z-10 h-3.5 w-3.5 -translate-x-1/2 fill-haldi text-[#D69A00] drop-shadow-sm" aria-label="Highest score" />
                  )}
                  <AvatarSvg avatar={p.avatar} size={compact ? 28 : 34} />
                </span>
                {latestPlayerMessage && bubbleText && (
                  <PlayerChatBubble
                    key={latestPlayerMessage.id}
                    messageId={latestPlayerMessage.id}
                    text={bubbleText}
                    durationMs={3_000}
                    playerId={p.playerId}
                  />
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );

  const renderChatMessages = () => (
    <>
      {recentMsgs.length === 0 && (
        <p className="p-3 text-center text-xs font-semibold text-muted">
          Guesses and chat appear here.
        </p>
      )}
      {recentMsgs.map((m) => {
        if (m.type === 'system') {
          const isTurn = m.text.includes('choosing') || m.text.includes('drawing');
          const isEnd = m.text.includes('The word was');
          const isJoin = m.text.includes('joined');
          const isLeave = m.text.includes('left') || m.text.includes('removed');
          return (
            <p
              key={m.id}
              className={`break-words px-2.5 py-1.5 text-xs font-bold leading-snug ${
                isEnd
                  ? 'bg-[#DCFCE7] text-[#166534] dark:bg-patra/20 dark:text-patra'
                  : isTurn
                    ? 'text-[#2563EB] dark:text-[#7CB3FF]'
                    : isJoin
                      ? 'text-[#15803D] dark:text-patra'
                      : isLeave
                        ? 'text-[#DC2626] dark:text-[#FF8585]'
                        : 'text-[#B45309] dark:text-haldi'
              }`}
            >
              {m.text}
            </p>
          );
        }
        return (
          <div key={m.id} className="px-2 py-2">
          <MessageBubble
            message={m}
            player={room.players.find((p) => p.playerId === m.playerId)}
            myPlayerId={myPlayerId}
          />
          </div>
        );
      })}
    </>
  );

  const guessForm = (
    <form onSubmit={submit} className="guess-composer border-t border-line bg-surface p-2">
      <div className="flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface2 px-3 py-1.5 shadow-inner transition focus-within:border-[#2F6FD6] focus-within:ring-2 focus-within:ring-[#2F6FD6]/15">
        <input
          className="min-h-8 min-w-0 flex-1 bg-transparent py-1 text-base font-semibold text-ink outline-none placeholder:text-muted/70"
          value={input}
          maxLength={120}
          placeholder={placeholder}
          onChange={(e) => {
            const next = e.target.value;
            if (countGuessCharacters(next) <= 80) setInput(next);
          }}
          onFocus={() => {
            setSendError('');
            if (window.matchMedia('(max-width: 1023px)').matches) setMobileTyping(true);
          }}
          onBlur={() => setMobileTyping(false)}
          aria-label={isDrawer ? 'Chat message' : 'Your guess or chat message'}
          aria-describedby="guess-character-count"
          autoComplete="off"
          enterKeyHint="send"
        />
        <span id="guess-character-count" className="shrink-0 rounded-full bg-surface px-2 py-1 text-[11px] font-bold tabular-nums text-muted" aria-live="polite">{guessCharacterCount || ''}</span>
        <button
          type="submit"
          onMouseDown={(e) => e.preventDefault()}
          disabled={!input.trim() || sendingMessage}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2F6FD6] text-white shadow-sm transition hover:bg-[#255bb5] active:scale-95 disabled:opacity-40"
          aria-label={isDrawer ? 'Send chat message' : 'Send guess or chat message'}
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
      {sendError && <p role="status" className="px-2 pt-1 text-xs font-semibold text-red-600">{sendError}</p>}
    </form>
  );

  const currentDrawingReacted = Boolean(drawingLikeState && drawingLikeState.drawingId === room.drawingId && drawingLikeState.reacted);
  const currentDrawingLikeCount = drawingLikeState && drawingLikeState.drawingId === room.drawingId
    ? drawingLikeState.totalLikes
    : room.drawingLikeCount ?? 0;
  const currentDrawingDislikeCount = drawingLikeState && drawingLikeState.drawingId === room.drawingId
    ? drawingLikeState.totalDislikes
    : room.drawingDislikeCount ?? 0;
  const canvasThumbsSlot = !isDrawer && !me?.isSpectator && !currentDrawingReacted && room.status === 'drawing' ? (
    <>
      <button
        type="button"
        onClick={() => setDrawingLike(true)}
        disabled={!room.drawingId || reactionPending}
        title="Like this drawing (+10 points for the drawer)"
        aria-label={`Like drawing, ${currentDrawingLikeCount} likes`}
        className="flex h-8 min-w-14 items-center justify-center gap-1 rounded-full border border-patra/40 bg-patra/90 px-2 text-white shadow-sm transition hover:scale-105 active:scale-95 disabled:opacity-60"
      >
        <Heart className="h-4 w-4" />
        <span className="min-w-3 text-xs font-extrabold tabular-nums">{currentDrawingLikeCount}</span>
      </button>
      <button
        type="button"
        onClick={() => setDrawingLike(false)}
        disabled={!room.drawingId || reactionPending}
        title="Dislike this drawing"
        aria-label={`Dislike drawing, ${currentDrawingDislikeCount} dislikes`}
        className="flex h-8 min-w-14 items-center justify-center gap-1 rounded-full border border-alta/40 bg-alta/90 px-2 text-white shadow-sm transition hover:scale-105 active:scale-95 disabled:opacity-60"
      >
        <ThumbsDown className="h-4 w-4" />
        <span className="min-w-3 text-xs font-extrabold tabular-nums">{currentDrawingDislikeCount}</span>
      </button>
      {reactionError && <span role="status" className="max-w-36 rounded-lg bg-white/95 px-2 py-1 text-[10px] font-bold text-red-700 shadow">{reactionError}</span>}
    </>
  ) : null;

  const boardMessages = showBoardMessages && room.status === 'drawing' && !mobileTyping
    ? chatMessages.filter((m) => m.type !== 'system').slice(-2).map((m) => (
      <span key={m.id} className="max-w-full truncate rounded-full bg-[#e8e8e8]/95 px-2.5 py-1 text-[11px] font-semibold text-[#333] shadow-sm">
        {m.type === 'like' ? '👍 ' : m.type === 'dislike' ? '👎 ' : ''}{m.playerId === myPlayerId ? 'You' : m.nickname}: {m.text}
      </span>
    )) : null;

  const visibleCanvasOverlay = canvasOverlay ?? (showCorrectGuessConfetti ? (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
      <Confetti burst />
    </div>
  ) : null);

  return (
    <div
      className={`game-room alpona-bg relative isolate flex min-h-[100dvh] flex-col text-ink ${mobileTyping ? 'game-room-typing' : ''}`}
    >
      <KolkataRoadScene
        timeLeft={room.timeLeft}
        duration={room.settings.drawTime}
        isDrawing={room.status === 'drawing'}
      />
      {/* Top Guessing Bar: Timer + Round | Center GUESS THIS / Blanks | Settings + Leave */}
      <header className="sticky top-0 z-30 bg-nil text-white shadow-md">
        <div className="game-header-grid mx-auto grid max-w-[1800px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-3 py-2 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-4">
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <span
              role="timer"
              aria-label={`${room.timeLeft} seconds left`}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-display text-sm font-extrabold sm:px-3.5 sm:text-base ${
                urgent ? 'ak-shake bg-alta text-white' : 'bg-haldi text-nil'
              }`}
            >
              <Timer className="h-4 w-4" /> {room.timeLeft}
            </span>
            <span className="font-display text-xs font-extrabold whitespace-nowrap sm:text-base">
              <span className="sm:hidden">R{room.currentRound}/{room.totalRounds}</span>
              <span className="hidden sm:inline">Round {room.currentRound} of {room.totalRounds}</span>
            </span>
          </div>

          <div className="order-3 col-span-2 min-w-0 rounded-xl bg-white/10 px-2 py-1.5 text-center sm:order-none sm:col-span-1 sm:bg-transparent sm:py-0">
            {secretWord && room.status === 'drawing' && (isDrawer || me?.hasGuessedThisTurn) ? (
              <HeaderHintStrip
                label={isDrawer ? 'DRAW THIS' : 'YOU GOT IT'}
                hint=""
                groups={[]}
                wordText={secretWord.word}
              />
            ) : room.status === 'drawing' ? (
              <HeaderHintStrip
                label="GUESS THIS"
                hint={room.wordHint}
                groups={room.wordLengthGroups}
              />
            ) : (
              <span className="font-display text-xs font-bold uppercase tracking-wider text-white/75 sm:text-sm">
                {room.status === 'picking'
                  ? 'Word Selection'
                  : room.status === 'round_end'
                    ? 'Round Complete'
                    : 'Game Over'}
              </span>
            )}
          </div>

          <div className="order-2 flex items-center gap-1.5 sm:order-none">
            {isHost && (
              <button
                type="button"
                onClick={() => void toggleVisibility()}
                disabled={visibilityPending}
                data-visibility={room.isPublic ? 'public' : 'private'}
                aria-label={`Room is ${room.isPublic ? 'public' : 'private'}. Make it ${room.isPublic ? 'private' : 'public'}`}
                title={visibilityError || `Room is ${room.isPublic ? 'public' : 'private'}; click to make it ${room.isPublic ? 'private' : 'public'}`}
                className={`room-visibility-toggle flex h-8 items-center justify-center gap-1 rounded-full border px-2 text-[10px] font-extrabold transition hover:bg-white/20 disabled:opacity-60 sm:h-9 sm:px-2.5 sm:text-xs ${room.isPublic ? 'border-emerald-300/40 bg-emerald-400/20 text-emerald-100' : 'border-white/30 bg-white/10 text-white'}`}
              >
                <Globe className="h-4 w-4" />
                <span>{visibilityPending ? 'Saving' : room.isPublic ? 'Public' : 'Private'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              aria-label="Game settings"
              title="Settings"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20 sm:h-9 sm:w-9"
            >
              <Settings className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              aria-label="Leave room"
              title="Leave room"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 transition hover:bg-alta/80 sm:h-9 sm:w-9"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        {room.status === 'drawing' && (
          <div className="h-1 overflow-hidden bg-white/15" aria-hidden="true">
            <div className="h-full rounded-r-full bg-haldi transition-[width] duration-300" style={{ width: `${Math.max(0, Math.min(100, room.timeLeft / room.settings.drawTime * 100))}%` }} />
          </div>
        )}
        <AlponaStrip />
      </header>

      {/* Main Game Workspace: Desktop = 3 Columns (Players | Canvas+ToolsBelow | Side Chat), Mobile = Canvas+Tools -> Side-by-Side Players+Chat */}
      <main className="game-workspace relative z-10 mx-auto flex w-full max-w-[1800px] flex-1 flex-col gap-3 px-2 py-2 sm:px-4 sm:py-3 md:min-h-0 md:grid md:grid-cols-[150px_minmax(0,1fr)_230px] md:items-stretch md:gap-2 lg:grid-cols-[190px_minmax(0,1fr)_290px] lg:gap-3 xl:grid-cols-[230px_minmax(0,1fr)_340px]">
        {/* DESKTOP LEFT: Players */}
        <aside className="panel hidden min-h-0 p-2.5 md:flex md:flex-col md:overflow-hidden">
          <h2 className="mb-2 px-1 font-display text-base font-extrabold">
            Players ({ranked.length})
          </h2>
          {renderPlayersList(false)}
        </aside>

        {/* CENTER: Drawing Canvas + Below Toolbar (niche hater samne) */}
        <section className="game-board-area relative min-w-0">
          <GameCanvas
            canDraw={canDraw}
            strokes={room.canvasHistory}
            onEmitStroke={onEmitStroke}
            onUndo={onUndoStroke}
            onClear={onClearCanvas}
            overlay={visibleCanvasOverlay}
            topRightSlot={canvasThumbsSlot}
            boardMessages={boardMessages}
          />
          {room.status === 'drawing' && me?.hasGuessedThisTurn && secretWord && (
            <div className="mt-2 flex items-center justify-center gap-2 rounded-xl border border-patra/30 bg-white/95 px-3 py-2 text-center shadow-sm" role="status">
              <Check className="h-4 w-4 shrink-0 text-patra-deep" />
              <span className="text-xs font-bold text-ink sm:text-sm">You guessed it: <strong>{secretWord.word}</strong></span>
            </div>
          )}
          {room.status === 'round_end' && room.correctGuessCount === 0 && room.lastRevealedWord && (
            <div className="mt-2 flex items-center justify-center gap-2 rounded-xl border border-haldi/50 bg-white/95 px-3 py-2 text-center shadow-sm" role="status">
              <span className="text-xs font-bold text-ink sm:text-sm">Nobody guessed it. The word was: <strong>{room.lastRevealedWord}</strong></span>
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-0 top-1/3 z-20 h-40" aria-hidden="true">
            {floatingReactions.map((r) => {
              const left = 8 + (r.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0) % 72);
              return (
                <div key={r.id} className="absolute bottom-0 flex animate-floatUp flex-col items-center" style={{ left: `${left}%` }}>
                  <span className="text-4xl drop-shadow">{r.emoji}</span>
                  <span className="rounded-full bg-nil/85 px-2 py-0.5 text-[10px] font-bold text-white">
                    {r.nickname}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Desktop chat stays below the drawing board. */}
        <aside className="panel hidden h-[calc(100dvh-138px)] min-h-[280px] min-w-0 flex-col overflow-hidden md:flex">
          <div className="border-b border-line px-3 py-2 font-display text-sm font-extrabold">
            Live Chat & Guesses
          </div>
          <div ref={desktopChatRef} onScroll={updateChatStickPosition} className="scroll-thin flex-1 divide-y divide-line/35 overflow-y-auto" aria-live="polite">
            {renderChatMessages()}
          </div>
          {guessForm}
        </aside>

        {/* MOBILE BELOW CANVAS: Configurable Top/Bottom Input + Side-by-Side Players & Chat (matching mobile screenshot) */}
        <div className="mobile-game-chat flex flex-1 flex-col gap-2 md:hidden">
          {prefs.mobileChatInputLayout === 'top' && (
            <div
              ref={mobileGuessFormRef}
              style={mobileTyping ? { top: `${guessComposerTop}px`, bottom: 'auto' } : undefined}
              className="mobile-guess-form overflow-hidden rounded-2xl border border-line bg-surface shadow-sm"
            >
              {guessForm}
            </div>
          )}

          <div className="mobile-chat-panels grid min-h-[160px] flex-1 grid-cols-[minmax(0,44fr)_minmax(0,56fr)] gap-2 sm:min-h-[200px]">
            <div className="panel flex flex-col overflow-hidden p-1.5">
              <h2 className="px-2 pb-1.5 pt-1 font-display text-sm font-extrabold">Players</h2>
              {renderPlayersList(true)}
            </div>
            <div className="panel flex flex-col overflow-hidden">
              <h2 className="border-b border-line px-2.5 py-2 font-display text-sm font-extrabold">Chat</h2>
              <div
                ref={mobileChatRef}
                onScroll={updateChatStickPosition}
                className="scroll-thin max-h-[34dvh] flex-1 divide-y divide-line/35 overflow-y-auto"
                aria-live="polite"
              >
                {renderChatMessages()}
              </div>
            </div>
          </div>

          {prefs.mobileChatInputLayout === 'bottom' && (
            <div
              ref={mobileGuessFormRef}
              style={mobileTyping ? { top: `${guessComposerTop}px`, bottom: 'auto' } : undefined}
              className="mobile-guess-form sticky bottom-0 z-20 overflow-hidden rounded-2xl border border-line bg-surface shadow-md safe-pb"
            >
              {guessForm}
            </div>
          )}
        </div>
      </main>

      <SettingsModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
        roomVisibility={{
          isPublic: room.isPublic,
          canChange: isHost,
          pending: visibilityPending,
          error: visibilityError,
          onToggle: () => void toggleVisibility(),
        }}
      />
      {visibilityError && <span className="sr-only" role="status">{visibilityError}</span>}
    </div>
  );
}
