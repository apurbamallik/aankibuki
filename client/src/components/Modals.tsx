import { Database, Moon, ShieldCheck, Settings, Sun, Trash2, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import boyCharPng from '../assets/ui/boy-character.png';
import girlCharPng from '../assets/ui/girl-character.png';
import { useTheme } from '../context/ThemeContext';
import { localSqlite, type LocalSqliteStats } from '../db/localSqlite';
import { api } from '../services/api';
import { soundEngine } from '../services/sound';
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

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { dark, toggleDark } = useTheme();
  const [sfx, setSfx] = useState(soundEngine.isEnabled());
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

  const Row = ({ icon, title, hint, on, onToggle }: { icon: ReactNode; title: string; hint: string; on: boolean; onToggle: () => void }) => (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface2 p-3.5">
      <div className="flex items-center gap-3">
        {icon}
        <div>
          <p className="font-display text-base font-bold leading-tight">{title}</p>
          <p className="text-sm text-muted">{hint}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={title}
        onClick={onToggle}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? 'bg-patra' : 'bg-line'}`}
      >
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </div>
  );

  return (
    <Modal open={open} onClose={onClose} title="Settings">
      <div className="space-y-3">
        <Row
          icon={sfx ? <Volume2 className="h-5 w-5 text-patra" /> : <VolumeX className="h-5 w-5 text-muted" />}
          title="Sound effects"
          hint="Guess chimes, countdown ticks and the winner fanfare"
          on={sfx}
          onToggle={() => {
            setSfx(!sfx);
            soundEngine.setEnabled(!sfx);
          }}
        />
        <Row
          icon={dark ? <Moon className="h-5 w-5 text-haldi" /> : <Sun className="h-5 w-5 text-haldi-deep" />}
          title="Night mode"
          hint="Deep indigo dusk instead of pale morning"
          on={dark}
          onToggle={toggleDark}
        />
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface2 p-3.5">
          <div className="flex items-center gap-3">
            <Database className="h-5 w-5 text-patra" />
            <div>
              <p className="font-display text-base font-bold leading-tight">Phone SQLite Chat DB</p>
              <p className="text-sm text-muted">
                {sqliteStats
                  ? `${sqliteStats.chatCount} chats · ${sqliteStats.gamesCount} games (${sqliteStats.engine === 'sqlite-wasm' ? 'SQLite Worker' : 'Local'})`
                  : 'Stored locally on your device for zero lag'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={clearingDb || (sqliteStats?.chatCount ?? 0) === 0}
            onClick={() => void handleClearSqlite()}
            className="flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink transition hover:border-alta disabled:opacity-45"
          >
            <Trash2 className="h-3.5 w-3.5 text-alta" />
            Clear
          </button>
        </div>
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
