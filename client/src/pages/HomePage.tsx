import { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, Dices, DoorClosed, Globe, LogIn, Moon, Play, Sparkles, Sun, Trophy, User, Users } from 'lucide-react';
import cloud1Png from '../assets/ui/cloud-1.png';
import cloud2Png from '../assets/ui/cloud-2.png';
import { AankibukiLogo } from '../components/AankibukiLogo';
import { AlponaStrip } from '../components/Alpona';
import { AvatarPicker, generateRandomNickname } from '../components/AvatarPicker';
import { AvatarSvg } from '../components/AvatarSvg';
import { HeroIllustration } from '../components/HeroIllustration';
import { BackendSetupModal, GlobalLeaderboardModal, HowToPlayModal, ProfileModal, SettingsModal } from '../components/Modals';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';
import { BACKEND_MISSING_CODE, SERVER_CHANGED_EVENT } from '../services/serverConfig';
import { EDITION_PRESETS, type PlayerAvatar, type PublicRoomSummary, type Region, type WordCategory } from '../types';

interface HomePageProps {
  nickname: string;
  avatar: PlayerAvatar;
  initialRoomCode: string;
  busy: boolean;
  errorBanner: string | null;
  onNicknameChange: (name: string) => void;
  onAvatarChange: (avatar: PlayerAvatar) => void;
  onPlayPublic: (region: Region) => void;
  onCreatePrivateRoom: (region: Region, categories: WordCategory[]) => void;
  onJoinRoom: (roomCode: string, asSpectator: boolean) => void;
  onOpenAdmin: () => void;
}

/** Atmospheric Kolkata heritage backdrop silhouettes (Victoria Memorial & colonnade domes). */
function HeritageBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Subtle warm cream-gold sky wash & sunlit glow */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_40%,rgba(255,219,120,0.22),transparent_60%),radial-gradient(ellipse_at_18%_25%,rgba(255,233,170,0.28),transparent_55%)] dark:opacity-25" />

      {/* Drifting clouds */}
      <img
        src={cloud1Png}
        alt=""
        draggable={false}
        className="ak-cloud-drift absolute left-[4%] top-[19%] w-24 opacity-45 dark:opacity-15"
      />
      <img
        src={cloud2Png}
        alt=""
        draggable={false}
        className="ak-cloud-drift-slow absolute right-[4%] top-[15%] w-28 opacity-45 dark:opacity-15"
      />

      {/* Left Victoria Memorial & tree silhouette */}
      <svg
        viewBox="0 0 380 190"
        className="absolute bottom-4 left-0 w-72 opacity-30 sm:w-[400px] dark:opacity-10"
        fill="#DFBE6F"
      >
        <path d="M0 190 V138 H28 V116 H48 V98 C48 80 78 80 78 98 V116 H100 V92 H122 V68 C122 44 166 44 166 68 V92 H188 V116 H214 V144 H245 V190 Z" />
        <rect x="141" y="28" width="6" height="22" rx="3" />
        <circle cx="144" cy="24" r="5" />
        <rect x="60" y="70" width="4" height="16" rx="2" />
        <circle cx="290" cy="166" r="24" fill="#F2C864" opacity="0.6" />
        <circle cx="315" cy="172" r="18" fill="#F2C864" opacity="0.5" />
      </svg>

      {/* Right heritage colonnade domes */}
      <svg
        viewBox="0 0 390 190"
        className="absolute bottom-4 right-0 w-72 opacity-30 sm:w-[410px] dark:opacity-10"
        fill="#DFBE6F"
      >
        <path d="M90 190 V142 H130 V112 H164 V82 C164 56 218 56 218 82 V112 H256 V95 H292 V64 C292 40 340 40 340 64 V104 H390 V190 Z" />
        <rect x="313" y="26" width="6" height="18" rx="3" />
        <rect x="188" y="42" width="6" height="20" rx="3" />
        <circle cx="58" cy="168" r="22" fill="#F2C864" opacity="0.55" />
      </svg>
    </div>
  );
}

export function HomePage({
  nickname,
  avatar,
  initialRoomCode,
  busy,
  errorBanner,
  onNicknameChange,
  onAvatarChange,
  onPlayPublic,
  onCreatePrivateRoom,
  onJoinRoom,
  onOpenAdmin,
}: HomePageProps) {
  const { dark, toggleDark } = useTheme();
  const [code, setCode] = useState(initialRoomCode);
  const [joinOpen, setJoinOpen] = useState(Boolean(initialRoomCode));
  const [asSpectator, setAsSpectator] = useState(false);
  const [editionId, setEditionId] = useState<string>(EDITION_PRESETS[0]!.id);
  const [online, setOnline] = useState(1);
  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [modal, setModal] = useState<'how' | 'settings' | 'board' | 'profile' | 'server' | null>(null);

  const edition = EDITION_PRESETS.find((e) => e.id === editionId) ?? EDITION_PRESETS[0]!;
  const trimmed = code.trim();
  const joinable = rooms.filter((r) => r.status === 'waiting' && r.playerCount < r.maxPlayers).slice(0, 3);

  useEffect(() => {
    if (initialRoomCode) {
      setCode(initialRoomCode);
      setJoinOpen(true);
    }
  }, [initialRoomCode]);

  useEffect(() => {
    if (errorBanner === BACKEND_MISSING_CODE) {
      setModal('server');
    }
  }, [errorBanner]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const meta = await api.getMeta();
        if (!alive) return;
        setOnline(Math.max(1, meta.onlinePlayers));
        setRooms(meta.publicRooms);
      } catch {
        /* ignore cold wakeup */
      }
    };
    void load();
    const id = setInterval(() => void load(), 12_000);
    const onServerChanged = () => void load();
    window.addEventListener(SERVER_CHANGED_EVENT, onServerChanged);
    return () => {
      alive = false;
      clearInterval(id);
      window.removeEventListener(SERVER_CHANGED_EVENT, onServerChanged);
    };
  }, []);

  return (
    <div className="alpona-bg relative flex min-h-[100dvh] flex-col justify-between overflow-x-hidden font-sans text-ink">
      <HeritageBackdrop />

      {/* Top decorative Bengali pattern border */}
      <AlponaStrip className="relative z-20 shrink-0 shadow-[0_2px_6px_rgba(200,32,47,0.18)]" />

      {/* Header / Navbar */}
      <header className="relative z-20 mx-auto flex w-full max-w-[1220px] items-center justify-between gap-2 px-4 pt-3.5 pb-1 sm:px-8">
        <a href="#top" className="focus-visible:outline-none" aria-label="Aankibuki home">
          <AankibukiLogo compact />
        </a>

        <nav className="flex items-center gap-2 sm:gap-5" aria-label="Main navigation">
          <a
            href="#top"
            className="hidden border-b-[2.5px] border-[#FF5A5F] pb-1 font-display text-[17px] font-semibold text-ink md:inline-block"
          >
            Home
          </a>
          <button
            type="button"
            onClick={() => setModal('how')}
            className="hidden pb-1 font-display text-[17px] font-semibold text-ink/75 transition hover:text-ink md:inline-block"
          >
            How to Play
          </button>
          <button
            type="button"
            onClick={() => setModal('board')}
            className="hidden pb-1 font-display text-[17px] font-semibold text-ink/75 transition hover:text-ink md:inline-block"
          >
            Leaderboard
          </button>

          {/* Online Pill with subtle live ping halo */}
          <span className="inline-flex items-center gap-2 rounded-full border border-[#E5DEC9] bg-white/95 px-3 py-1 text-xs font-bold text-ink shadow-[0_2px_8px_rgba(20,33,61,0.07)] backdrop-blur-sm dark:border-line dark:bg-surface sm:px-3.5 sm:py-1.5 sm:text-[13px]">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1FB35A] opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#1FB35A]" />
            </span>
            <span>{online} online</span>
          </span>

          {/* Compact mobile modal buttons */}
          <button
            type="button"
            onClick={() => setModal('how')}
            aria-label="How to Play"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DED5BF] bg-white/95 text-ink shadow-sm dark:border-line dark:bg-surface md:hidden"
          >
            <BookOpen className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setModal('board')}
            aria-label="Leaderboard"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DED5BF] bg-white/95 text-ink shadow-sm dark:border-line dark:bg-surface md:hidden"
          >
            <Trophy className="h-4 w-4" />
          </button>

          {/* Night / Light Theme Toggle */}
          <button
            type="button"
            onClick={toggleDark}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DED5BF] bg-white/95 text-ink shadow-[0_2px_8px_rgba(20,33,61,0.07)] transition hover:scale-105 active:scale-95 dark:border-line dark:bg-surface"
          >
            {dark ? <Sun className="h-4 w-4 text-haldi" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Circular Profile Avatar */}
          <button
            type="button"
            onClick={() => setModal('profile')}
            aria-label="Open player profile"
            className="rounded-full border-[2px] border-white ring-[2.5px] ring-[#14213D] shadow-[0_3px_10px_rgba(20,33,61,0.16)] transition hover:scale-105 active:scale-95 dark:border-[#182646] dark:ring-haldi"
          >
            <AvatarSvg avatar={avatar} size={38} />
          </button>
        </nav>
      </header>

      {/* Main Two-Column Hero Section */}
      <main
        id="top"
        className="relative z-10 mx-auto grid w-full max-w-[1220px] flex-1 items-center gap-7 px-4 py-4 sm:px-8 lg:grid-cols-[minmax(0,465px)_minmax(0,1fr)] lg:gap-8 lg:py-2"
      >
        {/* LEFT COLUMN */}
        <section className="animate-rise relative flex flex-col items-start">
          {/* Decorative crimson burst lines + tilted yellow banner ribbon */}
          <div className="relative flex items-center">
            <svg
              viewBox="0 0 28 28"
              className="mr-1.5 -mt-3 h-7 w-7 shrink-0 text-[#E04338]"
              aria-hidden="true"
            >
              <path d="M22 6 L12 2" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              <path d="M18 15 L6 14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              <path d="M21 23 L13 26" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <span className="ribbon ribbon-gold -rotate-[1.6deg] px-6 py-1 text-[13.5px] font-bold tracking-tight shadow-[0_4px_12px_rgba(216,159,0,0.28)] sm:text-[14.5px]">
              Draw It. Guess It. Bangla Style!
            </span>
          </div>

          {/* Two-Line Navy Display Heading + Red Hand-Drawn Underline */}
          <h1 className="mt-3.5 font-display text-[3.15rem] font-bold leading-[0.94] tracking-tight text-ink drop-shadow-[0_1px_0_rgba(255,255,255,0.65)] sm:text-[4.2rem] lg:text-[4.65rem] dark:drop-shadow-none">
            Koto paro
            <br />
            <span className="relative inline-block">
              aankte?
              <svg
                viewBox="0 0 320 20"
                className="absolute -bottom-2.5 left-0 h-4 w-[104%]"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  className="ak-underline"
                  d="M4 11 C75 18, 175 4, 316 9"
                  fill="none"
                  stroke="#F44E46"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mt-4 max-w-[395px] text-[16.5px] font-semibold leading-snug text-muted sm:text-[18px]">
            Your friends draw. You guess. Let the chaos begin.
          </p>

          {/* Controls Stack */}
          <div className="mt-5 w-full max-w-[440px] space-y-3">
            {/* Show error/closed banner ONLY when an actual error or room-close event occurred */}
            {errorBanner === BACKEND_MISSING_CODE ? (
              <button
                type="button"
                onClick={() => setModal('server')}
                className="animate-rise flex w-full items-center justify-between gap-2.5 rounded-full bg-[#FAD2CF] px-4 py-2 text-left text-[13.5px] font-bold text-[#E12D39] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] transition hover:bg-[#f7c3bf] dark:bg-alta/25 dark:text-[#FF9592]"
              >
                <span className="flex items-center gap-2 truncate">
                  <DoorClosed className="h-4 w-4 shrink-0" />
                  Multiplayer backend not linked yet
                </span>
                <span className="shrink-0 underline">Connect Server</span>
              </button>
            ) : (
              errorBanner && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="animate-rise flex items-center gap-2.5 rounded-full bg-[#FAD2CF] px-4 py-2 text-[14px] font-bold text-[#E12D39] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:bg-alta/25 dark:text-[#FF9592]"
                >
                  <DoorClosed className="h-4 w-4 shrink-0" />
                  <span className="truncate">{errorBanner}</span>
                </div>
              )
            )}

            {/* Live public room alert pill (shown cleanly only when an open room is waiting) */}
            {!errorBanner && joinable.length > 0 && (
              <button
                type="button"
                onClick={() => setJoinOpen(true)}
                className="flex w-full items-center justify-between gap-2 rounded-full border border-[#BFEAD1] bg-[#E8FAF0] px-4 py-2 text-left text-[13.5px] font-bold text-[#117A3D] transition hover:bg-[#D9F6E6] dark:border-patra/40 dark:bg-patra/15 dark:text-patra"
              >
                <span className="flex items-center gap-2 truncate">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  {joinable.length} public adda room{joinable.length > 1 ? 's' : ''} open right now
                </span>
                <span className="shrink-0 underline">Join</span>
              </button>
            )}

            {/* Username Pill Input + Randomize Dice Button */}
            <div className="flex items-center gap-2 rounded-full border border-[#DBD1B8] bg-white py-1.5 pl-4 pr-1.5 shadow-[0_4px_14px_rgba(20,33,61,0.07)] transition focus-within:border-[#FFC83D] focus-within:ring-4 focus-within:ring-[#FFC83D]/25 dark:border-line dark:bg-surface">
              <User className="h-5 w-5 shrink-0 text-[#5D6B8A] dark:text-muted" />
              <input
                aria-label="Your username"
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent py-1 text-[16px] font-bold text-ink outline-none placeholder:text-muted/65"
                value={nickname}
                maxLength={20}
                placeholder="Addabaj72"
                onChange={(e) => onNicknameChange(e.target.value)}
              />
              <button
                type="button"
                onClick={() => onNicknameChange(generateRandomNickname())}
                aria-label="Generate random username"
                title="Generate random username"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#FFD452] to-[#FFBD1A] text-[#14213D] shadow-[0_2px_0_#D29400] transition hover:scale-105 active:translate-y-0.5 active:scale-95"
              >
                <Dices className="h-4 w-4 stroke-[2.3]" />
              </button>
            </div>

            {/* Circular Avatar Selector (new PNGs + previous vector characters) */}
            <div className="py-1">
              <AvatarPicker avatar={avatar} onChange={onAvatarChange} />
            </div>

            {/* Word Edition Selector */}
            <label className="flex items-center gap-3">
              <span className="shrink-0 text-[14px] font-bold text-muted">Word edition</span>
              <div className="relative flex-1">
                <select
                  aria-label="Word edition"
                  value={editionId}
                  onChange={(e) => setEditionId(e.target.value)}
                  className="w-full appearance-none rounded-full border border-[#DBD1B8] bg-white py-2.5 pl-4 pr-9 text-[14px] font-bold text-ink shadow-[0_4px_12px_rgba(20,33,61,0.06)] outline-none transition focus:border-[#FFC83D] focus:ring-4 focus:ring-[#FFC83D]/25 dark:border-line dark:bg-surface"
                >
                  {EDITION_PRESETS.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/70" />
              </div>
            </label>

            {/* Primary Action Buttons: Create Room & Join Room */}
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => onCreatePrivateRoom(edition.region, edition.categories)}
                className="shine flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-gradient-to-b from-[#1B2D55] to-[#111D37] px-5 py-3.5 font-display text-[17px] font-bold text-white shadow-[0_5px_0_#070D1C,0_10px_20px_rgba(20,33,61,0.18)] transition hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 active:shadow-[0_1px_0_#070D1C] disabled:opacity-55"
              >
                <Play className="h-4 w-4 fill-current" />
                Create Room
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => setJoinOpen((v) => !v)}
                aria-expanded={joinOpen}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#FFE48E] bg-gradient-to-b from-[#FFD452] to-[#FFC024] px-5 py-3.5 font-display text-[17px] font-bold text-[#14213D] shadow-[0_5px_0_#D89B00,0_10px_20px_rgba(216,155,0,0.18)] transition hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0.5 active:shadow-[0_1px_0_#D89B00] disabled:opacity-55"
              >
                <Users className="h-4 w-4 stroke-[2.4]" />
                Join Room
              </button>
            </div>

            {/* Expandable Join Room / Quick Matchmaking Panel */}
            {joinOpen && (
              <div className="panel animate-rise space-y-2.5 p-3.5 shadow-[0_10px_28px_rgba(20,33,61,0.12)]">
                <form
                  className="space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (trimmed) onJoinRoom(trimmed.toUpperCase(), asSpectator);
                  }}
                >
                  <div className="flex gap-2">
                    <input
                      aria-label="Room code"
                      autoFocus
                      className="field font-mono uppercase tracking-[0.22em]"
                      value={code}
                      maxLength={12}
                      placeholder="ENTER CODE"
                      onChange={(e) => setCode(e.target.value.replace(/[^a-zA-Z0-9]/g, ''))}
                    />
                    <button
                      type="submit"
                      disabled={busy || trimmed.length < 3}
                      className="btn btn-navy shrink-0 px-4 text-base"
                    >
                      <LogIn className="h-4 w-4" /> Join
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-muted">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-nil"
                        checked={asSpectator}
                        onChange={(e) => setAsSpectator(e.target.checked)}
                      />
                      Just watch (spectator)
                    </label>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onPlayPublic(edition.region)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-patra/15 px-3 py-1 text-xs font-bold text-patra-deep transition hover:bg-patra/25 dark:text-patra"
                    >
                      <Globe className="h-3.5 w-3.5" /> Play Public Adda
                    </button>
                  </div>
                </form>

                {joinable.length > 0 && (
                  <div className="border-t border-line pt-2">
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                      Open public rooms
                    </p>
                    <div className="grid gap-1.5 sm:grid-cols-3">
                      {joinable.map((r) => (
                        <button
                          key={r.roomId}
                          type="button"
                          disabled={busy}
                          onClick={() => onJoinRoom(r.roomCode, false)}
                          className="flex items-center justify-between rounded-xl border border-line bg-surface2 px-2.5 py-1.5 text-left text-xs font-bold transition hover:border-haldi"
                        >
                          <span className="font-mono">{r.roomCode}</span>
                          <span className="text-patra-deep dark:text-patra">
                            {r.playerCount}/{r.maxPlayers}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: Animated Layered PNG Hero Scene */}
        <section className="animate-rise relative" style={{ animationDelay: '90ms' }}>
          <HeroIllustration />
        </section>
      </main>

      {/* Bottom decorative Bengali pattern border */}
      <AlponaStrip className="relative z-20 shrink-0 shadow-[0_-2px_6px_rgba(200,32,47,0.18)]" />

      <HowToPlayModal open={modal === 'how'} onClose={() => setModal(null)} />
      <SettingsModal
        open={modal === 'settings'}
        onClose={() => setModal(null)}
        onOpenServerSetup={() => setModal('server')}
      />
      <GlobalLeaderboardModal open={modal === 'board'} onClose={() => setModal(null)} />
      <BackendSetupModal
        open={modal === 'server'}
        onClose={() => setModal(null)}
      />
      <ProfileModal
        open={modal === 'profile'}
        nickname={nickname}
        avatar={avatar}
        onSave={(n, a) => {
          onNicknameChange(n);
          onAvatarChange(a);
        }}
        onClose={() => setModal(null)}
        onOpenSettings={() => setModal('settings')}
        onOpenAdmin={onOpenAdmin}
      />
    </div>
  );
}
