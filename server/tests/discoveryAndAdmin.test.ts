import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type AppServerBundle, createAppServer } from '../src/app.js';
import { env } from '../src/config/env.js';
import { dataStore } from '../src/repositories/dataStore.js';
import { WordDiscoveryService } from '../src/word-discovery/wordDiscoveryService.js';

describe('Well-Known Bengali Word Discovery, Offline Resilience & Admin APIs', () => {
  let bundle: AppServerBundle;

  beforeEach(async () => {
    await dataStore.init({ skipMongo: true, skipDiskPersist: true });
    bundle = createAppServer({ disableRateLimit: true });
  });

  afterEach(async () => {
    await bundle.closeAll();
  });

  it('ignores internet trending feeds and accepts ONLY well-known Bengali-specific cultural words', async () => {
    const requestedUrls: string[] = [];
    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      requestedUrls.push(url);
      if (url.includes('prop=langlinks|pageviews')) {
        const isObscure = url.includes('Obscure');
        return new Response(
          JSON.stringify({
            query: {
              pages: {
                '1': {
                  langlinks: isObscure
                    ? []
                    : [{ '*': 'a' }, { '*': 'b' }, { '*': 'c' }, { '*': 'd' }, { '*': 'e' }, { '*': 'f' }],
                  pageviews: isObscure ? { '2026-12-01': 15 } : { '2026-12-01': 18500 },
                },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('en.wikipedia.org/api/rest_v1/page/summary')) {
        const title = decodeURIComponent(url.split('/summary/')[1] ?? '').replace(/_/g, ' ');
        if (url.includes('Modak') || url.includes('Chhattisgarh') || url.includes('Shankarpali')) {
          return new Response(
            JSON.stringify({
              type: 'standard',
              title,
              description: 'State or snack in Maharashtra or Indian Ocean',
              extract: `${title} is well known outside Bengal.`,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            type: 'standard',
            title,
            description: 'Traditional Bengali dish and festival sweet from West Bengal and Bangladesh',
            extract: `${title} is a beloved Bengali sweet enjoyed across Kolkata and Dhaka.`,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('bn.wikipedia.org') && url.includes('prop=langlinks')) {
        return new Response(
          JSON.stringify({
            query: {
              pages: {
                '1': { langlinks: [{ '*': 'Basantotsav' }] },
                '2': { langlinks: [{ '*': 'Miya Kholipha' }] },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('en.wikipedia.org')) {
        return new Response(
          JSON.stringify({
            continue: { cmcontinue: 'page|next-cursor-123' },
            query: {
              categorymembers: [
                { title: 'Patali Sandesh' },
                { title: 'Modak' },
                { title: 'Shankarpali' },
                { title: 'INS Netaji Subhas' },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('bn.wikipedia.org')) {
        return new Response(
          JSON.stringify({
            query: { categorymembers: [{ title: 'পায়েস_রান্না' }] },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({ search: [{ label: 'Kanthal Bichi' }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const svc = new WordDiscoveryService(dataStore, mockFetch, 0);
    const log = await svc.runDiscovery('scheduled');

    expect(log.status).toBe('success');
    expect(requestedUrls.some((u) => u.includes('trends.google.com') || u.includes('pageviews/top'))).toBe(false);
    expect(log.queuedPendingCount).toBeGreaterThanOrEqual(2);

    const pendingWords = dataStore
      .getAllWords({ approvalStatus: 'pending', limit: 200 })
      .words.map((w) => w.canonicalWord);
    expect(pendingWords).toContain('Patali Sandesh');
    expect(pendingWords).not.toContain('Modak');
    expect(pendingWords).not.toContain('Shankarpali');
    expect(pendingWords).not.toContain('INS Netaji Subhas');
    expect(pendingWords).not.toContain('Miya Kholipha');
  });

  it('queues verified well-known Bengali words into PENDING until admin approves', async () => {
    dataStore.updateEngineConfig({ autoApproveValidatedDiscovery: false });

    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('en.wikipedia.org/api/rest_v1/page/summary')) {
        return new Response(
          JSON.stringify({
            type: 'standard',
            title: 'Begun Bahar',
            description: 'Spiced glazed aubergine in Bengali cuisine',
            extract: 'A popular Bengali fish dish eaten across West Bengal and Bangladesh.',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('prop=langlinks|pageviews')) {
        return new Response(
          JSON.stringify({
            query: {
              pages: {
                '1': {
                  langlinks: [{ '*': 'a' }, { '*': 'b' }, { '*': 'c' }, { '*': 'd' }, { '*': 'e' }, { '*': 'f' }],
                  pageviews: { '2026-12-01': 9500 },
                },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('en.wikipedia.org')) {
        return new Response(
          JSON.stringify({
            query: { categorymembers: [{ title: 'Begun Bahar' }] },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ search: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const svc = new WordDiscoveryService(dataStore, mockFetch, 0);
    const log = await svc.runDiscovery('manual');

    expect(log.queuedPendingCount).toBeGreaterThanOrEqual(1);

    const pendingRes = dataStore.getAllWords({
      search: 'Begun Bahar',
      approvalStatus: 'pending',
    });
    expect(pendingRes.total).toBe(1);
    const discoveredWord = pendingRes.words[0]!;
    expect(discoveredWord.approvalStatus).toBe('pending');
    expect(
      dataStore.getApprovedEnabledWords().some((w) => w.wordId === discoveredWord.wordId),
    ).toBe(false);

    const loginRes = await request(bundle.app)
      .post('/api/admin/login')
      .send({ username: env.adminUsername, password: env.adminPassword })
      .expect(200);
    const token = loginRes.body.token as string;

    await request(bundle.app)
      .patch(`/api/admin/words/${discoveredWord.wordId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ approvalStatus: 'approved', enabled: true })
      .expect(200);

    expect(
      dataStore.getApprovedEnabledWords().some((w) => w.wordId === discoveredWord.wordId),
    ).toBe(true);
  });

  it('continues game & word endpoints seamlessly even when online discovery fails (offline resilience)', async () => {
    const failingFetch: typeof fetch = async () => {
      throw new Error('ENOTFOUND en.wikipedia.org');
    };
    const svc = new WordDiscoveryService(dataStore, failingFetch, 0);
    const log = await svc.runDiscovery('manual');

    expect(log.status).toBe('offline_fallback');
    expect(log.queuedPendingCount).toBe(0);

    const health = await request(bundle.app).get('/api/health').expect(200);
    expect(health.body.approvedWordCount).toBeGreaterThanOrEqual(2000);
  });

  it('enforces strict admin JWT auth and full CRUD / ban / engine settings endpoints', async () => {
    await request(bundle.app).get('/api/admin/overview').expect(401);
    await request(bundle.app)
      .post('/api/admin/login')
      .send({ username: env.adminUsername, password: 'wrong-password' })
      .expect(401);

    const loginRes = await request(bundle.app)
      .post('/api/admin/login')
      .send({ username: env.adminUsername, password: env.adminPassword })
      .expect(200);
    const token = loginRes.body.token as string;

    const addRes = await request(bundle.app)
      .post('/api/admin/words')
      .set('Authorization', `Bearer ${token}`)
      .send({
        word: 'Kancha Lonka',
        alternatives: ['Kacha Lonka'],
        category: 'Bengali Food',
        difficulty: 'easy',
        region: 'Both',
        approved: true,
      })
      .expect(201);

    const createdId = addRes.body.word.wordId as string;

    await request(bundle.app)
      .put('/api/admin/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ recentWordCooldownMinutes: 45, minAvailableWordPool: 40 })
      .expect(200);

    expect(dataStore.getEngineConfig().recentWordCooldownMinutes).toBe(45);

    await request(bundle.app)
      .delete(`/api/admin/words/${createdId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(dataStore.getWordById(createdId)).toBeUndefined();
  });
});
