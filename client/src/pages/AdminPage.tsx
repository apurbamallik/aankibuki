import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  Database,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api, setAdminToken } from '../services/api';
import {
  type ApprovalStatus,
  type Difficulty,
  type Region,
  WORD_CATEGORIES,
  type WordCategory,
  type WordEngineAdminConfig,
  type WordEntry,
} from '../types';

type AdminTab = 'overview' | 'pending' | 'words' | 'engine' | 'rooms';

export function AdminPage({ onExitAdmin }: { onExitAdmin: () => void }) {
  const [authed, setAuthed] = useState<boolean>(
    Boolean(sessionStorage.getItem('aankibuki_admin_token')),
  );
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof api.adminOverview>> | null>(null);
  const [words, setWords] = useState<WordEntry[]>([]);
  const [wordsTotal, setWordsTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<ApprovalStatus | 'all'>('all');

  const [newWord, setNewWord] = useState('');
  const [newAlts, setNewAlts] = useState('');
  const [newCat, setNewCat] = useState<WordCategory>('Bengali Food');
  const [newDiff, setNewDiff] = useState<Difficulty>('easy');
  const [newRegion, setNewRegion] = useState<Region>('Both');

  const [bannedInput, setBannedInput] = useState('');
  const [configDraft, setConfigDraft] = useState<WordEngineAdminConfig | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const data = await api.adminOverview();
      setOverview(data);
      setConfigDraft(data.engineConfig);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('token')) {
        setAdminToken(null);
        setAuthed(false);
      }
      setNotice(msg);
    }
  }, []);

  const loadWords = useCallback(
    async (statusOverride?: ApprovalStatus | 'all') => {
      try {
        const res = await api.adminWords({
          search,
          category: filterCat,
          approvalStatus: statusOverride ?? filterStatus,
          limit: 80,
          offset: 0,
        });
        setWords(res.words);
        setWordsTotal(res.total);
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Failed loading words');
      }
    },
    [search, filterCat, filterStatus],
  );

  useEffect(() => {
    if (!authed) return;
    void loadOverview();
  }, [authed, loadOverview]);

  useEffect(() => {
    if (!authed) return;
    if (tab === 'pending') void loadWords('pending');
    if (tab === 'words') void loadWords();
  }, [authed, tab, loadWords]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setBusy(true);
    try {
      const res = await api.adminLogin(username, password);
      setAdminToken(res.token);
      setAuthed(true);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  const handleTriggerDiscovery = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await api.adminTriggerDiscovery();
      setNotice(
        `Discovery finished (${res.log.status}): discovered ${res.log.discoveredCount}, queued pending ${res.log.queuedPendingCount}, skipped duplicates ${res.log.skippedDuplicateCount}.`,
      );
      await loadOverview();
      if (tab === 'pending') await loadWords('pending');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Discovery trigger failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAddWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.trim()) return;
    setNotice(null);
    try {
      const alts = newAlts
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await api.adminAddWord({
        word: newWord.trim(),
        alternatives: alts,
        category: newCat,
        difficulty: newDiff,
        region: newRegion,
        approved: true,
      });
      setNotice(`Added "${res.word.canonicalWord}" into ${res.word.category}.`);
      setNewWord('');
      setNewAlts('');
      await Promise.all([loadOverview(), loadWords()]);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to add word');
    }
  };

  if (!authed) {
    return (
      <div className="min-h-screen bangla-canvas-bg flex items-center justify-center p-4 safe-pb">
        <form
          onSubmit={handleLogin}
          className="bg-white dark:bg-navy-light border-2 border-navy/15 dark:border-slate-700 rounded-3xl p-6 sm:p-8 max-w-md w-full space-y-4 game-card animate-pop"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-navy dark:text-mango">
              <div className="w-10 h-10 rounded-2xl bg-coral text-white flex items-center justify-center shadow-sm">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display font-bold text-2xl leading-tight">Admin Console</h1>
                <p className="text-[11px] font-bold text-navy/55 dark:text-slate-400">
                  AANKIBUKI Control Deck
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onExitAdmin}
              className="px-3 py-1.5 rounded-xl bg-cream-warm dark:bg-navy text-xs font-extrabold text-navy dark:text-slate-200 border border-navy/10 hover:bg-mango/30 flex items-center gap-1 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Home
            </button>
          </div>

          {loginError && (
            <div className="p-3 rounded-2xl bg-coral/15 border border-coral/30 text-coral text-xs font-bold">
              {loginError}
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-extrabold uppercase tracking-wide text-navy/70 dark:text-slate-300">
              Username
            </span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl border-2 border-navy/15 dark:border-slate-600 bg-cream dark:bg-navy text-sm font-bold text-navy dark:text-white focus:outline-none focus:border-mint transition"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-extrabold uppercase tracking-wide text-navy/70 dark:text-slate-300">
              Password
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Default local dev password in .env.example"
              className="w-full px-4 py-3 rounded-2xl border-2 border-navy/15 dark:border-slate-600 bg-cream dark:bg-navy text-sm font-bold text-navy dark:text-white focus:outline-none focus:border-mint transition"
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3.5 rounded-2xl bg-coral hover:bg-coral-hover text-white font-display font-bold text-lg btn-3d disabled:opacity-60"
          >
            Sign In to Dashboard
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bangla-canvas-bg text-navy dark:text-slate-100 pb-8 safe-pb">
      <header className="sticky top-0 z-30 bg-navy text-white border-b-4 border-mango shadow-md px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExitAdmin}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-extrabold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Game
          </button>
          <h1 className="font-display font-bold text-lg sm:text-xl flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-mango text-navy flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <span>AANKIBUKI Admin</span>
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setAdminToken(null);
            setAuthed(false);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-coral hover:bg-coral-hover text-white text-xs font-extrabold btn-3d"
        >
          <LogOut className="w-3.5 h-3.5" /> Logout
        </button>
      </header>

      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'overview', label: 'Overview & Discovery' },
              {
                id: 'pending',
                label: `Pending Approval (${overview?.wordStats.pending ?? 0})`,
              },
              { id: 'words', label: `Word Database (${overview?.wordStats.total ?? 0})` },
              { id: 'engine', label: 'No-Repeat Engine & Bans' },
              { id: 'rooms', label: `Active Rooms (${overview?.activeRooms.length ?? 0})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold transition btn-3d ${
                tab === t.id
                  ? 'bg-mango text-navy border-2 border-navy/15'
                  : 'bg-white dark:bg-navy-light border-2 border-navy/10 dark:border-slate-700 text-navy/80 dark:text-slate-200 hover:border-mango'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {notice && (
          <div className="p-3.5 rounded-2xl bg-mango/25 dark:bg-mango/15 border-2 border-mango text-navy dark:text-mango text-sm font-bold flex items-center justify-between gap-2">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs font-extrabold underline opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: Overview & Online Discovery */}
        {tab === 'overview' && overview && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              {[
                { label: 'Approved Words', val: overview.wordStats.approved },
                { label: 'Pending Review', val: overview.wordStats.pending },
                { label: 'Never Used', val: overview.wordStats.neverUsed },
                { label: 'Total Word Uses', val: overview.wordStats.totalUsages },
                { label: 'Online Sockets', val: overview.onlinePlayers },
                { label: 'Guest Profiles', val: overview.totalRegisteredPlayers },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white dark:bg-navy-light p-4 rounded-2xl border-2 border-navy/10 dark:border-slate-700 game-card"
                >
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-navy/55 dark:text-slate-400">
                    {stat.label}
                  </p>
                  <p className="font-display font-bold text-2xl mt-1 text-navy dark:text-mango">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>

            <div className="bg-white dark:bg-navy-light p-5 rounded-3xl border-2 border-navy/10 dark:border-slate-700 game-card flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display font-bold text-lg flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-mango" />
                  Well-Known Bengali Cultural Word Discovery
                </h2>
                <p className="text-xs text-navy/60 dark:text-slate-400">
                  Schedule: <code>{overview.scheduler.dailyDiscoveryCron}</code> · Max words/category:{' '}
                  <strong>
                    {overview.engineConfig.maxWordsPerCategory === 0
                      ? 'Unlimited'
                      : overview.engineConfig.maxWordsPerCategory}
                  </strong>{' '}
                  · Auto-approve Bengali finds:{' '}
                  <strong>{overview.engineConfig.autoApproveValidatedDiscovery ? 'ON' : 'OFF'}</strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleTriggerDiscovery()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-mint hover:brightness-105 text-navy text-xs font-extrabold btn-3d disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                  Run Discovery Now
                </button>
                <button
                  type="button"
                  onClick={() => void api.adminDeduplicate().then((r) => {
                    setNotice(`Removed ${r.removedCount} duplicate entries.`);
                    void loadOverview();
                  })}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-navy dark:bg-slate-700 text-white text-xs font-extrabold btn-3d"
                >
                  <Database className="w-4 h-4" />
                  Deduplicate DB
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Discovery Logs */}
              <div className="bg-white dark:bg-navy-light p-5 rounded-3xl border-2 border-navy/10 dark:border-slate-700 game-card space-y-3">
                <h3 className="font-display font-bold text-base">Discovery Run Logs</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {overview.discoveryLogs.length === 0 && (
                    <p className="text-slate-500">No discovery runs recorded yet.</p>
                  )}
                  {overview.discoveryLogs.map((l) => (
                    <div key={l.id} className="p-2.5 rounded-xl bg-cream dark:bg-navy space-y-1">
                      <div className="flex items-center justify-between font-bold">
                        <span className="uppercase">{l.status}</span>
                        <span>{new Date(l.finishedAt).toLocaleString()}</span>
                      </div>
                      <p>
                        Discovered: {l.discoveredCount} · Auto-Added: {l.sourceSummary.auto_approved ?? 0} · Queued Pending:{' '}
                        {l.queuedPendingCount} · Duplicates Skipped: {l.skippedDuplicateCount}
                      </p>
                      {l.error && <p className="text-rose-500 truncate">{l.error}</p>}
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Global Used Words */}
              <div className="bg-white dark:bg-navy-light p-5 rounded-3xl border-2 border-navy/10 dark:border-slate-700 game-card space-y-3">
                <h3 className="font-display font-bold text-base">Recently Played Words</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {overview.recentWords.length === 0 && (
                    <p className="text-slate-500">No words played yet.</p>
                  )}
                  {overview.recentWords.map(({ word, record }) => (
                    <div
                      key={record.id}
                      className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-700/50"
                    >
                      <span className="font-bold">
                        {word?.canonicalWord ?? record.wordId}{' '}
                        <span className="font-normal text-slate-500">({word?.category ?? '—'})</span>
                      </span>
                      <span className="text-slate-400">{new Date(record.usedAt).toLocaleTimeString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Pending Discovered Words Approval Queue */}
        {tab === 'pending' && (
          <div className="bg-white dark:bg-navy-light p-5 rounded-3xl border-2 border-navy/10 dark:border-slate-700 game-card space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-display font-bold text-lg">
                Pending Discovered Words ({words.length})
              </h2>
              {words.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    void api
                      .adminBulkAction(
                        words.map((w) => w.wordId),
                        'approve',
                      )
                      .then((r) => {
                        setNotice(`Approved ${r.affected} discovered words!`);
                        void loadOverview();
                        void loadWords('pending');
                      })
                  }
                  className="px-4 py-2 rounded-2xl bg-mint text-navy text-xs font-extrabold btn-3d"
                >
                  Approve All Shown ({words.length})
                </button>
              )}
            </div>

            {words.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Queue is clean! Click &quot;Run Discovery Now&quot; in Overview to fetch fresh cultural Banglish candidates.
              </p>
            ) : (
              <div className="space-y-2">
                {words.map((w) => (
                  <div
                    key={w.wordId}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-700/50"
                  >
                    <div>
                      <p className="font-bold text-sm">{w.canonicalWord}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {w.category} · {w.difficulty} · {w.region} · source: {w.source}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void api
                            .adminUpdateWord(w.wordId, { approvalStatus: 'approved', enabled: true })
                            .then(() => {
                              void loadOverview();
                              void loadWords('pending');
                            })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void api
                            .adminUpdateWord(w.wordId, { approvalStatus: 'rejected', enabled: false })
                            .then(() => {
                              void loadOverview();
                              void loadWords('pending');
                            })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                      >
                        <X className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Full Word Database CRUD */}
        {tab === 'words' && (
          <div className="space-y-4">
            {/* Add Word Form */}
            <form
              onSubmit={handleAddWord}
              className="bg-white dark:bg-navy-light p-4 rounded-3xl border-2 border-navy/10 dark:border-slate-700 game-card grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end"
            >
              <label className="sm:col-span-2 block space-y-1">
                <span className="text-[11px] font-bold">New Banglish Word</span>
                <input
                  type="text"
                  value={newWord}
                  onChange={(e) => setNewWord(e.target.value)}
                  placeholder="e.g. Chotpoti"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-xs font-semibold"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-bold">Alternatives</span>
                <input
                  type="text"
                  value={newAlts}
                  onChange={(e) => setNewAlts(e.target.value)}
                  placeholder="Chotpoti,Chatpoti"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-bold">Category</span>
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as WordCategory)}
                  className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-xs font-semibold"
                >
                  {WORD_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-bold">Difficulty / Region</span>
                <div className="flex gap-1">
                  <select
                    value={newDiff}
                    onChange={(e) => setNewDiff(e.target.value as Difficulty)}
                    className="w-1/2 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-xs"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                  <select
                    value={newRegion}
                    onChange={(e) => setNewRegion(e.target.value as Region)}
                    className="w-1/2 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-xs"
                  >
                    <option value="Both">Both</option>
                    <option value="West Bengal">WB</option>
                    <option value="Bangladesh">BD</option>
                  </select>
                </div>
              </label>
              <button
                type="submit"
                className="py-2.5 px-4 rounded-2xl bg-coral hover:bg-coral-hover text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 btn-3d"
              >
                <Plus className="w-4 h-4" /> Add Word
              </button>
            </form>

            {/* Filter + Table */}
            <div className="bg-white dark:bg-navy-light p-4 rounded-3xl border-2 border-navy/10 dark:border-slate-700 game-card space-y-3">
              <div className="flex flex-wrap gap-2 items-center justify-between">
                <div className="flex flex-wrap gap-2 items-center">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search words..."
                      className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-xs"
                    />
                  </div>
                  <select
                    value={filterCat}
                    onChange={(e) => setFilterCat(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-xs"
                  >
                    <option value="all">All Categories</option>
                    {WORD_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value as ApprovalStatus | 'all')}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-xs"
                  >
                    <option value="all">All Status</option>
                    <option value="approved">Approved</option>
                    <option value="pending">Pending</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <span className="text-xs font-bold text-slate-500">{wordsTotal} matches</span>
              </div>

              <div className="overflow-x-auto max-h-[460px]">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-slate-200 dark:border-slate-700 text-slate-500 uppercase">
                    <tr>
                      <th className="py-2">Word</th>
                      <th>Category</th>
                      <th>Difficulty</th>
                      <th>Status</th>
                      <th>Uses</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {words.map((w) => (
                      <tr key={w.wordId}>
                        <td className="py-2 pr-2 font-bold">
                          {w.canonicalWord}
                          {w.alternatives.length > 0 && (
                            <span className="block text-[10px] font-normal text-slate-400">
                              {w.alternatives.slice(0, 3).join(', ')}
                            </span>
                          )}
                        </td>
                        <td className="pr-2">{w.category}</td>
                        <td className="capitalize pr-2">{w.difficulty}</td>
                        <td className="pr-2 capitalize">
                          {w.approvalStatus} {w.enabled ? '· ON' : '· OFF'}
                        </td>
                        <td>{w.usageCount}</td>
                        <td className="text-right space-x-1">
                          <button
                            type="button"
                            onClick={() =>
                              void api
                                .adminUpdateWord(w.wordId, { enabled: !w.enabled })
                                .then(() => void loadWords())
                            }
                            className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 font-bold"
                          >
                            {w.enabled ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void api.adminDeleteWord(w.wordId).then(() => {
                                void loadOverview();
                                void loadWords();
                              })
                            }
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Engine Config & Banned Words */}
        {tab === 'engine' && configDraft && overview && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white dark:bg-navy-light p-5 rounded-3xl border-2 border-navy/10 dark:border-slate-700 game-card space-y-3">
              <h2 className="font-display font-bold text-lg">Repetition Prevention Settings</h2>

              <label className="flex items-center justify-between text-xs font-bold p-2.5 rounded-xl bg-slate-50 dark:bg-slate-700/50">
                <span>Strict No-Repeat Within Same Room</span>
                <input
                  type="checkbox"
                  checked={configDraft.noRepeatWithinRoom}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, noRepeatWithinRoom: e.target.checked })
                  }
                />
              </label>

              <label className="flex items-center justify-between text-xs font-bold p-2.5 rounded-xl bg-slate-50 dark:bg-slate-700/50">
                <span>Global Least-Used Word Rotation</span>
                <input
                  type="checkbox"
                  checked={configDraft.globalRotationEnabled}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, globalRotationEnabled: e.target.checked })
                  }
                />
              </label>

              <label className="block space-y-1 text-xs font-bold">
                <span>Recent Word Cooldown (minutes)</span>
                <input
                  type="number"
                  value={configDraft.recentWordCooldownMinutes}
                  onChange={(e) =>
                    setConfigDraft({
                      ...configDraft,
                      recentWordCooldownMinutes: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700"
                />
              </label>

              <label className="flex items-center justify-between text-xs font-bold p-2.5 rounded-xl bg-slate-50 dark:bg-slate-700/50">
                <span>Auto-Approve Verified Bengali Cultural Words Without Pending Queue</span>
                <input
                  type="checkbox"
                  checked={configDraft.autoApproveValidatedDiscovery}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, autoApproveValidatedDiscovery: e.target.checked })
                  }
                />
              </label>

              <label className="block space-y-1 text-xs font-bold">
                <span>Background Cultural Sync Interval (minutes)</span>
                <input
                  type="number"
                  min={5}
                  value={configDraft.discoveryIntervalMinutes}
                  onChange={(e) =>
                    setConfigDraft({
                      ...configDraft,
                      discoveryIntervalMinutes: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700"
                />
              </label>

              <label className="block space-y-1 text-xs font-bold">
                <span>Max Words Per Category (0 = Unlimited!)</span>
                <input
                  type="number"
                  min={0}
                  value={configDraft.maxWordsPerCategory}
                  onChange={(e) =>
                    setConfigDraft({
                      ...configDraft,
                      maxWordsPerCategory: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700"
                />
              </label>

              <label className="block space-y-1 text-xs font-bold">
                <span>Player Word History Duration (hours)</span>
                <input
                  type="number"
                  value={configDraft.playerHistoryDurationHours}
                  onChange={(e) =>
                    setConfigDraft({
                      ...configDraft,
                      playerHistoryDurationHours: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700"
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  void api.adminUpdateSettings(configDraft).then(() => {
                    setNotice('Word Engine settings saved!');
                    void loadOverview();
                  })
                }
                className="w-full py-3 rounded-2xl bg-coral hover:bg-coral-hover text-white text-xs font-extrabold btn-3d"
              >
                Save Engine Configuration
              </button>
            </div>

            <div className="bg-white dark:bg-navy-light p-5 rounded-3xl border-2 border-navy/10 dark:border-slate-700 game-card space-y-3">
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                <Ban className="w-5 h-5 text-rose-500" /> Banned Words Filter
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={bannedInput}
                  onChange={(e) => setBannedInput(e.target.value)}
                  placeholder="Add blocked word..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    void api.adminAddBannedTerm(bannedInput).then(() => {
                      setBannedInput('');
                      void loadOverview();
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                >
                  Block
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {overview.bannedTerms.length === 0 && (
                  <p className="text-xs text-slate-400">No custom admin banned terms added yet.</p>
                )}
                {overview.bannedTerms.map((term) => (
                  <span
                    key={term}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 text-xs font-bold"
                  >
                    {term}
                    <button
                      type="button"
                      onClick={() =>
                        void api.adminRemoveBannedTerm(term).then(() => void loadOverview())
                      }
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: Active Rooms & Error Logs */}
        {tab === 'rooms' && overview && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white dark:bg-navy-light p-5 rounded-3xl border-2 border-navy/10 dark:border-slate-700 game-card space-y-3">
              <h2 className="font-display font-bold text-lg">Active Rooms</h2>
              {overview.activeRooms.length === 0 && (
                <p className="text-xs text-slate-500">No live rooms active right now.</p>
              )}
              {overview.activeRooms.map((r) => (
                <div
                  key={r.roomId}
                  className="flex items-center justify-between p-3 rounded-2xl bg-cream dark:bg-navy text-xs"
                >
                  <div>
                    <p className="font-bold">
                      Room {r.roomCode} ({r.isPublic ? 'Public' : 'Private'})
                    </p>
                    <p className="text-slate-500">
                      {r.status} · {r.playerCount} players · Round {r.currentRound}/{r.totalRounds} · Used Words:{' '}
                      {r.usedWordCount}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void api.adminCloseRoom(r.roomCode).then(() => void loadOverview())
                    }
                    className="px-3 py-1.5 rounded-xl bg-coral hover:bg-coral-hover text-white font-extrabold btn-3d"
                  >
                    Close
                  </button>
                </div>
              ))}
            </div>

            <div className="bg-white dark:bg-navy-light p-5 rounded-3xl border-2 border-navy/10 dark:border-slate-700 game-card space-y-3">
              <h2 className="font-display font-bold text-lg">System Error Logs</h2>
              <div className="space-y-1.5 max-h-64 overflow-y-auto text-xs">
                {overview.errorLogs.length === 0 && (
                  <p className="text-slate-500">Zero errors logged.</p>
                )}
                {overview.errorLogs.map((err) => (
                  <div key={err.id} className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40">
                    <span className="font-bold">[{err.scope}]</span> {err.message}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
