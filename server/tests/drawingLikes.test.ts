import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DataStore, type DrawingLikeInput } from '../src/repositories/dataStore.js';

describe('persistent drawing likes', () => {
  const tempDirs: string[] = [];
  const stores: DataStore[] = [];

  afterEach(async () => {
    for (const store of stores) store.close();
    stores.length = 0;
    for (const dir of tempDirs) await fs.rm(dir, { recursive: true, force: true });
    tempDirs.length = 0;
  });

  async function createStore(filePath: string) {
    const store = new DataStore();
    stores.push(store);
    await store.init({ localFilePath: filePath, skipMongo: true });
    return store;
  }

  function likeInput(playerId: string, drawingId = 'room-a:1:0:drawer'): DrawingLikeInput {
    return {
      drawingId,
      roomId: 'room-a',
      roomCode: 'AB1234',
      round: 1,
      turnIndex: 0,
      drawerPlayerId: 'drawer',
      playerId,
      nickname: playerId,
    };
  }

  it('stores one idempotent like or dislike per player and drawing', async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'aankibuki-likes-'));
    tempDirs.push(tempDir);
    const store = await createStore(path.join(tempDir, 'likes.sqlite'));

    expect(await store.setDrawingReaction(likeInput('p1'), true)).toMatchObject({ liked: true, totalLikes: 1, totalDislikes: 0, reacted: true, changed: true });
    expect(await store.setDrawingReaction(likeInput('p1'), true)).toMatchObject({ liked: true, totalLikes: 1, changed: false });

    const simultaneous = await Promise.all([
      store.setDrawingReaction(likeInput('p2'), true),
      store.setDrawingReaction(likeInput('p3'), true),
      store.setDrawingReaction(likeInput('p3'), true),
    ]);
    expect(simultaneous.at(-1)).toMatchObject({ liked: true, totalLikes: 3 });
    expect(await store.getDrawingLikeSummary('room-a:1:0:drawer', 'p3')).toMatchObject({ liked: true, disliked: false, reacted: true, totalLikes: 3, totalDislikes: 0 });
    expect(await store.getDrawingLikeSummary('room-a:1:1:drawer2', 'p3')).toMatchObject({ liked: false, disliked: false, reacted: false, totalLikes: 0, totalDislikes: 0 });

    expect(await store.setDrawingReaction(likeInput('p4'), false)).toMatchObject({ liked: false, disliked: true, reacted: true, totalLikes: 3, totalDislikes: 1, changed: true });
    expect(await store.setDrawingReaction(likeInput('p4'), true)).toMatchObject({ liked: false, disliked: true, totalLikes: 3, totalDislikes: 1, changed: false });
  });

  it('restores a player like after reopening the SQLite database', async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'aankibuki-like-rejoin-'));
    tempDirs.push(tempDir);
    const dbPath = path.join(tempDir, 'likes.sqlite');
    const firstStore = await createStore(dbPath);
    await firstStore.setDrawingReaction(likeInput('p1'), true);
    firstStore.close();

    const reopenedStore = await createStore(dbPath);
    expect(await reopenedStore.getDrawingLikeSummary('room-a:1:0:drawer', 'p1'))
      .toMatchObject({ liked: true, disliked: false, reacted: true, totalLikes: 1, totalDislikes: 0 });
  });
});
