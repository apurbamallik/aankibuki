import {
  CheckCircle2,
  Database,
  ExternalLink,
  HelpCircle,
  Keyboard,
  Moon,
  RotateCcw,
  Server,
  ShieldCheck,
  Settings,
  Sun,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import boyCharPng from '../assets/ui/boy-character.png';
import girlCharPng from '../assets/ui/girl-character.png';
import { useTheme } from '../context/ThemeContext';
import { localSqlite, type LocalSqliteStats } from '../db/localSqlite';
import { api } from '../services/api';
import {
  getConfiguredExternalBackendUrl,
  normalizeServerUrl,
  probeBackendStatus,
  setCustomServerUrl,
} from '../services/serverConfig';
import { resetSocketConnection } from '../services/socket';
import { soundEngine } from '../services/sound';
import { resetHotkeys, useGamePreferences, type HotkeyBindings } from '../utils/gameSettings';
import { EDITION_PRESETS, type PlayerAvatar } from '../types';
import { AvatarPicker, generateRandomNickname } from './AvatarPicker';
import { AvatarSvg } from './AvatarSvg';

function Modal({
  open,
  title,
  onClose,
  children,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-nil-deep/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`animate-rise flex max-h-[90dvh] w-full flex-col rounded-t-3xl border border-line bg-surface text-ink shadow-2xl sm:rounded-3xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-display text-2xl font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="btn btn-quiet h-9 w-9">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="scroll-thin overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>
  );
}

const STEPS = [
  ['One person draws', 'You get a few words to pick from. Pick one and sketch it — no letters, no numbers.'],
  ['Everyone else guesses', 'Type your guess in the chat. Words are Banglish, like “jhalmuri” or “rosogolla”.'],
  ['Faster guesses score more', 'The sooner you get it, the more points you earn. The drawer scores for every correct guess.'],
  ['Hints appear as time runs low', 'Letters are revealed one by one. A gold “close!” tells you that you’re nearly there.'],
] as const;

export function HowToPlayModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="How to play">
      <div className="mb-4 flex items-end justify-center gap-5 rounded-2xl bg-surface2 px-4 pt-3">
        <img src={boyCharPng} alt="Cartoon boy mascot" className="ak-bob h-28 w-auto object-contain" />
        <img
          src={girlCharPng}
          alt="Cartoon girl mascot"
          style={{ animationDelay: '0.8s' }}
          className="ak-bob h-28 w-auto object-contain"
        />
      </div>
      <ol className="space-y-3">
        {STEPS.map(([head, body], i) => (
          <li key={head} className="flex gap-3">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-alta font-display text-sm font-bold text-white">
              {i + 1}
            </span>
            <div>
              <p className="font-display text-lg font-bold leading-tight">{head}</p>
              <p className="text-[15px] text-muted">{body}</p>
            </div>
          </li>
        ))}
      </ol>
    </Modal>
  );
}

export function WordPacksModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [cats, setCats] = useState<Array<{ name: string; count: number }>>([]);
  useEffect(() => {
    if (!open) return;
    api.getCategories().then((r) => setCats(r.categories)).catch(() => setCats([]));
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} title="Word packs" wide>
      <div className="mb-5 grid gap-2 sm:grid-cols-2">
        {EDITION_PRESETS.map((p) => (
          <div key={p.id} className="rounded-2xl border border-line bg-surface2 p-3.5">
            <p className="font-display text-lg font-bold leading-tight">{p.label}</p>
            <p className="text-sm text-muted">{p.description}</p>
          </div>
        ))}
      </div>
      <p className="mb-2 font-display text-sm font-bold text-muted">All categories</p>
      <div className="flex flex-wrap gap-2">
        {cats.length === 0 && <p className="text-sm text-muted">Loading categories…</p>}
        {cats.map((c) => (
          <span key={c.name} className="rounded-full bg-surface2 px-3 py-1 text-sm font-semibold ring-1 ring-line">
            {c.name} <span className="text-muted">{c.count}</span>
          </span>
        ))}
      </div>
    </Modal>
  );
}

export function SettingsModal({
  open,
  onClose,
  onOpenServerSetup,
}: {
  open: boolean;
  onClose: () => void;
  onOpenServerSetup?: () => void;
}) {
  const { dark, toggleDark } = useTheme();
  const [prefs, updatePrefs] = useGamePreferences();
  const [sqliteStats, setSqliteStats] = useState<LocalSqliteStats | null>(null);
  const [clearingDb, setClearingDb] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void localSqlite.getStorageStats().then((stats) => {
      if (!cancelled) setSqliteStats(stats);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleClearSqlite = async () => {
    setClearingDb(true);
    try {
      await localSqlite.clearChat();
      const next = await localSqlite.getStorageStats();
      setSqliteStats(next);
    } finally {
      setClearingDb(false);
    }
  };

  const hotkeyFields: Array<{ key: keyof HotkeyBindings; label: string }> = [
    { key: 'brush', label: 'Brush' },
    { key: 'fill', label: 'Fill' },
    { key: 'undo', label: 'Undo' },
    { key: 'clear', label: 'Clear' },
    { key: 'swap', label: 'Swap' },
  ];

  return (
    <Modal open={open} onClose={onClose} title="Settings">
      <div className="space-y-4">
        {/* Volume slider */}
        <div className="rounded-2xl border border-line bg-surface2 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-2 font-display text-base font-bold">
              {prefs.volume > 0 ? (
                <Volume2 className="h-5 w-5 text-patra" />
              ) : (
                <VolumeX className="h-5 w-5 text-muted" />
              )}
              Volume {prefs.volume}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            aria-label="Master sound volume"
            value={prefs.volume}
            onChange={(e) => soundEngine.setVolume(Number(e.target.value))}
            className="h-2.5 w-full cursor-pointer accent-[#2F6FD6]"
          />
        </div>

        {/* Hotkeys */}
        <div className="rounded-2xl border border-line bg-surface2 p-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-2 font-display text-base font-bold">
              <Keyboard className="h-5 w-5 text-haldi-deep dark:text-haldi" />
              Hotkeys
            </span>
            <button
              type="button"
              onClick={() => resetHotkeys()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#2F6FD6] px-2.5 py-1 text-xs font-bold text-white transition hover:bg-[#265eb8]"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {hotkeyFields.map(({ key, label }) => (
              <label key={key} className="flex flex-col gap-1 text-center">
                <span className="text-xs font-bold text-muted">{label}</span>
                <input
                  type="text"
                  maxLength={1}
                  value={prefs.hotkeys[key]}
                  aria-label={`${label} hotkey`}
                  onChange={(e) => {
                    const ch = e.target.value.trim().toUpperCase().slice(-1);
                    if (!ch) return;
                    updatePrefs({ hotkeys: { ...prefs.hotkeys, [key]: ch } });
                  }}
                  className="w-full rounded-xl border border-line bg-surface py-1.5 text-center font-mono text-sm font-extrabold uppercase text-ink outline-none focus:border-[#2F6FD6]"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Miscellaneous (mobile layout & board controls) */}
        <div className="space-y-2.5 rounded-2xl border border-line bg-surface2 p-3.5">
          <p className="flex items-center gap-2 font-display text-base font-bold">
            <HelpCircle className="h-5 w-5 text-[#2F6FD6]" /> Miscellaneous
          </p>

          <label className="block space-y-1">
            <span className="text-xs font-bold text-muted">Mobile Chat Input Layout</span>
            <select
              value={prefs.mobileChatInputLayout}
              onChange={(e) =>
                updatePrefs({ mobileChatInputLayout: e.target.value === 'top' ? 'top' : 'bottom' })
              }
              className="field !py-1.5 text-sm"
            >
              <option value="bottom">Bottom</option>
              <option value="top">Top</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-bold text-muted">Brush Pressure Sensitivity</span>
            <select
              value={prefs.pressureSensitivity ? 'on' : 'off'}
              onChange={(e) => updatePrefs({ pressureSensitivity: e.target.value === 'on' })}
              className="field !py-1.5 text-sm"
            >
              <option value="on">On</option>
              <option value="off">Off</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-bold text-muted">
              Mobile Chat Bubbles (chat messages on drawing board)
            </span>
            <select
              value={prefs.mobileChatBubbles ? 'enabled' : 'disabled'}
              onChange={(e) => updatePrefs({ mobileChatBubbles: e.target.value === 'enabled' })}
              className="field !py-1.5 text-sm"
            >
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </select>
          </label>

          <div className="flex items-center justify-between pt-1">
            <span className="flex items-center gap-2 text-xs font-bold text-muted">
              {dark ? <Moon className="h-4 w-4 text-haldi" /> : <Sun className="h-4 w-4 text-haldi-deep" />}
              Theme Mode
            </span>
            <button
              type="button"
              onClick={toggleDark}
              className="rounded-xl border border-line bg-surface px-3 py-1 text-xs font-bold text-ink hover:border-haldi"
            >
              {dark ? 'Night (Indigo)' : 'Light (Cream)'}
            </button>
          </div>
        </div>

        {/* Local phone SQLite chat stats */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface2 p-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-patra" />
            <div>
              <p className="font-display text-sm font-bold leading-tight">Phone SQLite Chat DB</p>
              <p className="text-xs text-muted">
                {sqliteStats
                  ? `${sqliteStats.chatCount} chats · ${sqliteStats.gamesCount} games`
                  : 'Stored locally for zero lag'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={clearingDb || (sqliteStats?.chatCount ?? 0) === 0}
            onClick={() => void handleClearSqlite()}
            className="flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-3 py-1 text-xs font-bold text-ink transition hover:border-alta disabled:opacity-45"
          >
            <Trash2 className="h-3.5 w-3.5 text-alta" />
            Clear
          </button>
        </div>

        {/* Multiplayer backend connection */}
        {onOpenServerSetup && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface2 p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Server className="h-5 w-5 shrink-0 text-ink" />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold leading-tight">Multiplayer Server</p>
                <p className="truncate text-xs text-muted">
                  {getConfiguredExternalBackendUrl() || 'Default host origin'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenServerSetup();
              }}
              className="shrink-0 rounded-full border border-line bg-surface px-3 py-1 text-xs font-bold text-ink transition hover:border-haldi"
            >
              Configure
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}

export function ProfileModal({
  open,
  nickname,
  avatar,
  onSave,
  onClose,
  onOpenSettings,
  onOpenAdmin,
}: {
  open: boolean;
  nickname: string;
  avatar: PlayerAvatar;
  onSave: (name: string, av: PlayerAvatar) => void;
  onClose: () => void;
  onOpenSettings?: () => void;
  onOpenAdmin?: () => void;
}) {
  const [name, setName] = useState(nickname);
  const [av, setAv] = useState<PlayerAvatar>(avatar);
  useEffect(() => {
    if (open) {
      setName(nickname);
      setAv(avatar);
    }
  }, [open, nickname, avatar]);

  return (
    <Modal open={open} onClose={onClose} title="Your player">
      <div className="space-y-5">
        <AvatarPicker avatar={av} onChange={setAv} fullMode />
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-muted">Nickname</span>
          <input className="field" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="Pick a nickname" />
        </label>
        <div className="flex gap-2">
          <button type="button" className="btn btn-quiet flex-1 py-3" onClick={() => setName(generateRandomNickname())}>
            Suggest one
          </button>
          <button
            type="button"
            className="btn btn-red flex-[2] py-3 text-lg"
            onClick={() => {
              onSave(name.trim() || generateRandomNickname(), av);
              onClose();
            }}
          >
            Save changes
          </button>
        </div>
        {(onOpenSettings || onOpenAdmin) && (
          <div className="flex items-center justify-between border-t border-line pt-3 text-xs font-bold text-muted">
            {onOpenSettings && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="inline-flex items-center gap-1.5 hover:text-ink"
              >
                <Settings className="h-3.5 w-3.5" /> Sound & Storage Settings
              </button>
            )}
            {onOpenAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdmin();
                }}
                className="inline-flex items-center gap-1.5 hover:text-ink"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Admin Panel
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

export function GlobalLeaderboardModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Awaited<ReturnType<typeof api.getGlobalLeaderboard>> | null>(null);
  useEffect(() => {
    if (!open) return;
    setLoading(true);
    api.getGlobalLeaderboard().then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} title="Top players" wide>
      {loading && <p className="text-muted">Loading the leaderboard…</p>}
      {!loading && (!data || data.topPlayers.length === 0) && (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center">
          <Trophy className="mx-auto mb-2 h-8 w-8 text-haldi" />
          <p className="font-display text-lg font-bold">No scores yet</p>
          <p className="text-sm text-muted">Finish a game and your name lands here.</p>
        </div>
      )}
      <ol className="space-y-2">
        {data?.topPlayers.map((p, i) => (
          <li key={p.playerId} className="flex items-center gap-3 rounded-2xl border border-line bg-surface2 p-2.5">
            <span className={`w-7 text-center font-display text-xl font-extrabold ${i === 0 ? 'text-haldi' : 'text-muted'}`}>{i + 1}</span>
            <AvatarSvg avatar={p.avatar} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-base font-bold leading-tight">{p.nickname}</p>
              <p className="text-xs text-muted">
                {p.gamesWon} wins · {p.gamesPlayed} games · {p.correctGuesses} guesses
              </p>
            </div>
            <span className="font-display text-lg font-extrabold">{p.totalPoints.toLocaleString()}</span>
          </li>
        ))}
      </ol>
    </Modal>
  );
}

const RENDER_DEPLOY_URL = 'https://render.com/deploy?repo=https://github.com/apurbamallik/aankibuki';

export function BackendSetupModal({
  open,
  onClose,
  onConnected,
}: {
  open: boolean;
  onClose: () => void;
  onConnected?: () => void;
}) {
  const [serverInput, setServerInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusOk, setStatusOk] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setServerInput(getConfiguredExternalBackendUrl());
    setStatusError(null);
    setStatusOk(null);
  }, [open]);

  const handleConnect = async () => {
    const normalized = normalizeServerUrl(serverInput);
    if (!normalized) {
      setStatusError('Enter your Render / Node server URL (for example, https://aankibuki-api.onrender.com).');
      return;
    }

    setChecking(true);
    setStatusError(null);
    setStatusOk(null);

    try {
      let status = await probeBackendStatus(normalized, 15_000);
      if (status === 'waking') {
        setStatusOk('Server is waking up on free tier — retrying once…');
        await new Promise((r) => setTimeout(r, 3000));
        status = await probeBackendStatus(normalized, 20_000);
      }
      if (status !== 'ok') {
        setStatusOk(null);
        setStatusError(
          status === 'missing'
            ? `${normalized}/api/health returned 404 or HTML. Enter your Node/Render backend URL, not the Vercel URL.`
            : `Could not reach ${normalized}/api/health yet (server may still be deploying/booting). Please try again in a few seconds.`,
        );
        return;
      }

      setCustomServerUrl(normalized);
      resetSocketConnection();
      setStatusOk(`Connected to ${normalized}!`);
      onConnected?.();
      setTimeout(() => {
        onClose();
      }, 450);
    } finally {
      setChecking(false);
    }
  };

  const handleReset = () => {
    setCustomServerUrl('');
    resetSocketConnection();
    setServerInput('');
    setStatusError(null);
    setStatusOk('Reset to default host origin.');
  };

  return (
    <Modal open={open} onClose={onClose} title="Connect Multiplayer Server" wide>
      <div className="space-y-4">
        <div className="rounded-2xl border border-line bg-surface2 p-3.5 text-sm leading-relaxed text-muted">
          <p className="font-display text-[15px] font-bold text-ink">Why am I seeing this?</p>
          <p className="mt-1">
            This frontend is hosted on a static site host (like Vercel), which serves pages only and cannot run live{' '}
            <strong className="text-ink">Socket.IO</strong> multiplayer rooms. Connect your Aankibuki Node server URL
            below or deploy the full-stack server for free in 1 click on Render.
          </p>
        </div>

        {/* Option 1: Paste running backend URL */}
        <div className="space-y-2 rounded-2xl border border-line bg-surface2 p-4">
          <label htmlFor="backend-url-input" className="flex items-center gap-2 font-display text-base font-bold">
            <Server className="h-4 w-4 text-ink" /> Paste live backend URL
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="backend-url-input"
              type="url"
              value={serverInput}
              onChange={(e) => {
                setServerInput(e.target.value);
                setStatusError(null);
              }}
              placeholder="https://your-aankibuki-server.onrender.com"
              className="h-11 flex-1 rounded-xl border border-line bg-surface px-3.5 text-sm font-semibold text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-haldi"
              onKeyDown={(e) => e.key === 'Enter' && void handleConnect()}
            />
            <button
              type="button"
              onClick={() => void handleConnect()}
              disabled={checking}
              className="btn-haldi h-11 shrink-0 px-5 text-sm font-extrabold"
            >
              {checking ? 'Checking…' : 'Save & Connect'}
            </button>
          </div>

          {statusError && (
            <p className="rounded-xl bg-[#FAD2CF] px-3 py-2 text-xs font-bold text-[#E12D39] dark:bg-alta/25 dark:text-[#FF9592]">
              {statusError}
            </p>
          )}
          {statusOk && (
            <p className="flex items-center gap-1.5 rounded-xl bg-[#E8FAF0] px-3 py-2 text-xs font-bold text-[#117A3D] dark:bg-patra/20 dark:text-patra">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {statusOk}
            </p>
          )}

          <p className="text-xs text-muted">
            Tip: For permanent team builds on Vercel, add{' '}
            <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">VITE_SOCKET_URL</code> and{' '}
            <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">VITE_API_URL</code> in
            Vercel Project Settings → Environment Variables and redeploy, or share your site link with{' '}
            <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">?server=https://...</code>.
          </p>
        </div>

        {/* Option 2: 1-Click Render Full-Stack Deploy */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#BFEAD1] bg-[#E8FAF0] p-4 sm:flex-row sm:items-center dark:border-patra/40 dark:bg-patra/15">
          <div className="space-y-0.5">
            <p className="font-display text-base font-extrabold text-[#117A3D] dark:text-patra">
              Don’t have a backend URL yet?
            </p>
            <p className="text-xs font-semibold text-[#117A3D]/85 dark:text-ink/80">
              Deploy the free all-in-one server on Render (serves both UI + multiplayer rooms automatically).
            </p>
          </div>
          <a
            href={RENDER_DEPLOY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ink inline-flex h-10 shrink-0 items-center justify-center gap-1.5 px-4 text-sm font-bold"
          >
            Deploy on Render <ExternalLink className="h-4 w-4" />
          </a>
        </div>

        {getConfiguredExternalBackendUrl() && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-bold text-muted underline hover:text-ink"
            >
              Clear saved custom server URL
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
