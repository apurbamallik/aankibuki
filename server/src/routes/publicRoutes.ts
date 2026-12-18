import { Router } from 'express';
import { isMongoReady, isRedisReady } from '../config/db.js';
import type { GameManager } from '../game/GameManager.js';
import { dataStore } from '../repositories/dataStore.js';
import { wordScheduler } from '../scheduler/wordScheduler.js';
import { WORD_CATEGORIES } from '../types.js';

export function createPublicRouter(gameManager: GameManager): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    const wordStats = dataStore.getWordStatsSummary();
    res.json({
      status: 'ok',
      service: 'aankibuki-server',
      mongoConnected: isMongoReady(),
      redisConnected: isRedisReady(),
      approvedWordCount: wordStats.approved,
      totalWordCount: wordStats.total,
      onlinePlayers: gameManager.getOnlineCount(),
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  router.get('/meta', (_req, res) => {
    const categoryCounts = dataStore.getCategoryCounts();
    const publicRooms = gameManager.listPublicRooms();
    res.json({
      onlinePlayers: gameManager.getOnlineCount(),
      registeredGuests: dataStore.getTotalPlayerCount(),
      publicRooms,
      categories: WORD_CATEGORIES.map((name) => ({
        name,
        count: categoryCounts[name] ?? 0,
      })),
    });
  });

  router.get('/words/categories', (_req, res) => {
    const categoryCounts = dataStore.getCategoryCounts();
    const samples: Record<string, string[]> = {};
    for (const cat of WORD_CATEGORIES) {
      samples[cat] = dataStore
        .getCategoryWordsCached(cat)
        .slice(0, 4)
        .map((w) => w.canonicalWord);
    }

    const trendingOnlineWords = dataStore.getRecentDiscoveredWords(12).map((w) => ({
      word: w.canonicalWord,
      category: w.category,
      source: w.source,
    }));

    res.json({
      totalApproved: dataStore.getApprovedEnabledWords().length,
      autoDiscoveryEnabled: wordScheduler.getStatus().enabled,
      autoApproveEnabled: dataStore.getEngineConfig().autoApproveValidatedDiscovery,
      trendingOnlineWords,
      categories: WORD_CATEGORIES.map((name) => ({
        name,
        count: categoryCounts[name] ?? 0,
        samples: samples[name] ?? [],
      })),
    });
  });

  router.get('/rooms/:code', (req, res) => {
    const snap = gameManager.getRoomByCode(req.params.code);
    if (!snap) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    res.json({
      roomCode: snap.roomCode,
      isPublic: snap.isPublic,
      status: snap.status,
      playerCount: snap.players.filter((p) => !p.isSpectator).length,
      maxPlayers: snap.settings.maxPlayers,
      region: snap.settings.region,
      rounds: snap.settings.rounds,
      drawTime: snap.settings.drawTime,
    });
  });

  router.get('/leaderboard/global', (_req, res) => {
    const topPlayers = dataStore
      .listPlayers()
      .map((p) => ({
        playerId: p.playerId,
        nickname: p.nickname,
        avatar: p.avatar,
        totalPoints: p.statistics.totalPoints,
        gamesPlayed: p.statistics.gamesPlayed,
        gamesWon: p.statistics.gamesWon,
        correctGuesses: p.statistics.correctGuesses,
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, 25);

    const recentGames = dataStore.getGameHistory(15);
    res.json({ topPlayers, recentGames });
  });

  return router;
}
