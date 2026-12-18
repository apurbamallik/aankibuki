import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import type { GameManager } from '../game/GameManager.js';
import {
  AuthenticatedAdminRequest,
  requireAdmin,
  signAdminToken,
} from '../middleware/adminAuth.js';
import { dataStore } from '../repositories/dataStore.js';
import { wordScheduler } from '../scheduler/wordScheduler.js';
import {
  ApprovalStatus,
  Difficulty,
  Region,
  WORD_CATEGORIES,
  WordCategory,
} from '../types.js';

const LoginSchema = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(128),
});

const AddWordSchema = z.object({
  word: z.string().min(2).max(42),
  alternatives: z.array(z.string().max(42)).optional(),
  category: z.enum(WORD_CATEGORIES).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  region: z.enum(['West Bengal', 'Bangladesh', 'Both']).optional(),
  approved: z.boolean().default(true),
});

const PatchWordSchema = z.object({
  canonicalWord: z.string().min(2).max(42).optional(),
  alternatives: z.array(z.string().max(42)).optional(),
  category: z.enum(WORD_CATEGORIES).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  region: z.enum(['West Bengal', 'Bangladesh', 'Both']).optional(),
  approvalStatus: z.enum(['approved', 'pending', 'rejected']).optional(),
  enabled: z.boolean().optional(),
});

const BulkActionSchema = z.object({
  wordIds: z.array(z.string().min(1)).min(1).max(200),
  action: z.enum(['approve', 'reject', 'enable', 'disable', 'delete']),
});

const EngineConfigSchema = z.object({
  noRepeatWithinRoom: z.boolean().optional(),
  recentWordCooldownMinutes: z.number().int().min(0).max(10080).optional(),
  playerHistoryDurationHours: z.number().int().min(1).max(720).optional(),
  globalRotationEnabled: z.boolean().optional(),
  minAvailableWordPool: z.number().int().min(5).max(1000).optional(),
  maxWordsPerCategory: z.number().int().min(0).max(1000000).optional(),
  autoApproveValidatedDiscovery: z.boolean().optional(),
  discoveryIntervalMinutes: z.number().int().min(5).max(1440).optional(),
});

export function createAdminRouter(gameManager: GameManager): Router {
  const router = Router();

  router.post('/login', async (req, res) => {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Username and password are required' });
      return;
    }

    const admin = dataStore.getAdminByUsername(parsed.data.username.trim());
    if (!admin) {
      res.status(401).json({ error: 'Invalid admin credentials' });
      return;
    }

    const matches = await bcrypt.compare(parsed.data.password, admin.passwordHash);
    if (!matches) {
      res.status(401).json({ error: 'Invalid admin credentials' });
      return;
    }

    const token = signAdminToken(admin);
    res.json({
      token,
      user: {
        userId: admin.userId,
        username: admin.username,
        role: admin.role,
        permissions: admin.permissions,
      },
    });
  });

  // Protected admin routes below
  router.use(requireAdmin);

  router.get('/overview', (_req: AuthenticatedAdminRequest, res) => {
    res.json({
      totalRegisteredPlayers: dataStore.getTotalPlayerCount(),
      onlinePlayers: gameManager.getOnlineCount(),
      activeRooms: gameManager.listAllRoomsAdmin(),
      wordStats: dataStore.getWordStatsSummary(),
      categoryCounts: dataStore.getCategoryCounts(),
      engineConfig: dataStore.getEngineConfig(),
      scheduler: wordScheduler.getStatus(),
      discoveryLogs: dataStore.getDiscoveryLogs(15),
      bannedTerms: dataStore.getBannedTerms(),
      recentWords: dataStore.getRecentlyUsedWords(20),
      errorLogs: dataStore.getErrorLogs(30),
    });
  });

  router.get('/words', (req, res) => {
    const q = req.query;
    const category =
      typeof q.category === 'string' && q.category !== 'all'
        ? (q.category as WordCategory)
        : 'all';
    const difficulty =
      typeof q.difficulty === 'string' && q.difficulty !== 'all'
        ? (q.difficulty as Difficulty)
        : 'all';
    const region =
      typeof q.region === 'string' && q.region !== 'all'
        ? (q.region as Region)
        : 'all';
    const approvalStatus =
      typeof q.approvalStatus === 'string' && q.approvalStatus !== 'all'
        ? (q.approvalStatus as ApprovalStatus)
        : 'all';
    const enabled =
      q.enabled === 'true' ? true : q.enabled === 'false' ? false : 'all';

    const result = dataStore.getAllWords({
      search: typeof q.search === 'string' ? q.search : '',
      category,
      difficulty,
      region,
      approvalStatus,
      enabled,
      limit: Number(q.limit ?? 80),
      offset: Number(q.offset ?? 0),
    });
    res.json(result);
  });

  router.get('/words/recent', (req, res) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 50)));
    res.json({ items: dataStore.getRecentlyUsedWords(limit) });
  });

  router.post('/words', (req, res) => {
    const parsed = AddWordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid word payload', details: parsed.error.flatten() });
      return;
    }

    const result = dataStore.addWordCandidate({
      word: parsed.data.word,
      alternatives: parsed.data.alternatives,
      category: parsed.data.category,
      difficulty: parsed.data.difficulty,
      region: parsed.data.region,
      source: 'curated',
      approved: parsed.data.approved,
      confidence: 1,
    });

    if (!result.valid || !result.entry) {
      res.status(409).json({
        error: result.reason?.toLowerCase().includes('duplicate')
          ? 'Word (or phonetic alternative) already exists in database'
          : `Word rejected (${result.reason ?? 'invalid'})`,
      });
      return;
    }

    res.status(201).json({ word: result.entry });
  });

  router.patch('/words/:wordId', (req, res) => {
    const parsed = PatchWordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid update payload' });
      return;
    }
    const updated = dataStore.updateWord(req.params.wordId, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Word not found or canonical collision' });
      return;
    }
    res.json({ word: updated });
  });

  router.post('/words/bulk-action', (req, res) => {
    const parsed = BulkActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid bulk action payload' });
      return;
    }

    let affected = 0;
    for (const id of parsed.data.wordIds) {
      if (parsed.data.action === 'delete') {
        if (dataStore.deleteWord(id)) affected++;
      } else if (parsed.data.action === 'approve') {
        if (dataStore.updateWord(id, { approvalStatus: 'approved', enabled: true })) affected++;
      } else if (parsed.data.action === 'reject') {
        if (dataStore.updateWord(id, { approvalStatus: 'rejected', enabled: false })) affected++;
      } else if (parsed.data.action === 'enable') {
        if (dataStore.updateWord(id, { enabled: true })) affected++;
      } else if (parsed.data.action === 'disable') {
        if (dataStore.updateWord(id, { enabled: false })) affected++;
      }
    }
    res.json({ affected });
  });

  router.delete('/words/:wordId', (req, res) => {
    const deleted = dataStore.deleteWord(req.params.wordId);
    if (!deleted) {
      res.status(404).json({ error: 'Word not found' });
      return;
    }
    res.json({ ok: true });
  });

  router.post('/words/deduplicate', (_req, res) => {
    const result = dataStore.deduplicateWords();
    res.json(result);
  });

  router.get('/banned-words', (_req, res) => {
    res.json({ bannedTerms: dataStore.getBannedTerms() });
  });

  router.post('/banned-words', (req, res) => {
    const term = typeof req.body?.term === 'string' ? req.body.term.trim() : '';
    if (term.length < 2) {
      res.status(400).json({ error: 'Banned term must be at least 2 characters' });
      return;
    }
    const bannedTerms = dataStore.addBannedTerm(term);
    res.status(201).json({ bannedTerms });
  });

  router.delete('/banned-words/:term', (req, res) => {
    const bannedTerms = dataStore.removeBannedTerm(decodeURIComponent(req.params.term));
    res.json({ bannedTerms });
  });

  router.get('/settings', (_req, res) => {
    res.json({ engineConfig: dataStore.getEngineConfig() });
  });

  router.put('/settings', (req, res) => {
    const parsed = EngineConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid engine settings' });
      return;
    }
    const engineConfig = dataStore.updateEngineConfig(parsed.data);
    if (parsed.data.discoveryIntervalMinutes !== undefined) {
      wordScheduler.scheduleContinuousInterval();
    }
    res.json({ engineConfig });
  });

  router.post('/discovery/trigger', async (_req, res) => {
    try {
      const log = await wordScheduler.triggerDiscoveryNow('manual');
      res.json({ log });
    } catch (err) {
      res.status(409).json({ error: err instanceof Error ? err.message : 'Discovery failed' });
    }
  });

  router.get('/rooms', (_req, res) => {
    res.json({ rooms: gameManager.listAllRoomsAdmin() });
  });

  router.delete('/rooms/:roomCode', (req, res) => {
    const closed = gameManager.destroyRoomByCode(req.params.roomCode);
    if (!closed) {
      res.status(404).json({ error: 'Active room not found' });
      return;
    }
    res.json({ ok: true });
  });

  return router;
}
