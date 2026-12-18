import { type AddressInfo } from 'node:net';
import { io as ioc, type Socket as ClientSocket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type AppServerBundle, createAppServer } from '../src/app.js';
import { dataStore } from '../src/repositories/dataStore.js';
import type { PublicRoomSnapshot, WordChoice } from '../src/types.js';

function waitForEvent<T = unknown>(socket: ClientSocket, event: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      reject(new Error(`Timeout waiting for socket event "${event}"`));
    }, timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

function emitAck<T = Record<string, unknown>>(
  socket: ClientSocket,
  event: string,
  payload: unknown = {},
): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Ack timeout for ${event}`)), 4000);
    socket.emit(event, payload, (res: T) => {
      clearTimeout(t);
      resolve(res);
    });
  });
}

describe('Real-Time Multiplayer Socket.IO End-to-End Tests', () => {
  let bundle: AppServerBundle;
  let serverUrl: string;
  const openClients: ClientSocket[] = [];

  async function connectClient(): Promise<ClientSocket> {
    const client = ioc(serverUrl, {
      transports: ['websocket'],
      forceNew: true,
    });
    openClients.push(client);
    await waitForEvent(client, 'connect');
    return client;
  }

  beforeEach(async () => {
    await dataStore.init({ skipMongo: true, skipDiskPersist: true });
    bundle = createAppServer({
      disableRateLimit: true,
      gameManagerOptions: {
        pickTimeoutMs: 8000,
        roundEndDelayMs: 250,
        disconnectGraceMs: 5000,
        tickIntervalMs: 18,
      },
    });
    await new Promise<void>((resolve) => {
      bundle.httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = bundle.httpServer.address() as AddressInfo;
    serverUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    for (const c of openClients) {
      c.disconnect();
    }
    openClients.length = 0;
    await bundle.closeAll();
  });

  it('plays full private multiplayer flow: room creation, security, drawing sync, guessing, scoring, reconnect & capacity limit', async () => {
    const host = await connectClient();
    const p2 = await connectClient();
    const p3 = await connectClient();

    // 1. Host creates a private room capped at maxPlayers = 2
    const createRes = await emitAck<{ ok: boolean; room: PublicRoomSnapshot; playerId: string }>(
      host,
      'create_room',
      {
        nickname: 'Satyajit',
        isPublic: false,
        settings: {
          maxPlayers: 2,
          rounds: 3,
          drawTime: 90,
          customWords: ['Fuchka', 'Kacchi Biryani', 'Jhalmuri'],
          useCustomWordsOnly: true,
        },
      },
    );
    expect(createRes.ok, JSON.stringify(createRes)).toBe(true);
    const roomCode = createRes.room.roomCode;
    const hostPid = createRes.playerId;

    // 2. Player 2 joins private room
    const join2 = await emitAck<{ ok: boolean; room: PublicRoomSnapshot; playerId: string }>(
      p2,
      'join_room',
      { roomCode, nickname: 'Aparna' },
    );
    expect(join2.ok).toBe(true);
    expect(join2.room.players.length).toBe(2);

    // 3. Player 3 tries joining full room -> rejected cleanly!
    const join3 = await emitAck<{ ok: boolean; error: string }>(p3, 'join_room', {
      roomCode,
      nickname: 'ExtraPlayer',
    });
    expect(join3.ok).toBe(false);
    expect(join3.error.toLowerCase()).toContain('full');

    // 4. Security: non-host cannot update settings
    const badSettings = await emitAck<{ ok: boolean; error: string }>(p2, 'update_settings', {
      maxPlayers: 6,
    });
    expect(badSettings.ok).toBe(false);

    // Host expands maxPlayers to 3 so we can also test speed-tiered scoring later if desired; keep 2 players for fast turn test
    // Set up listeners before host starts game
    const p2SawSecretChoicePromise = waitForEvent(p2, 'word_choices', 700).catch(() => null);
    const hostChoicesPromise = waitForEvent<{ choices: WordChoice[] }>(host, 'word_choices');
    const roundStartedP2Promise = waitForEvent<PublicRoomSnapshot>(p2, 'round_started');

    const startRes = await emitAck<{ ok: boolean }>(host, 'start_game');
    expect(startRes.ok).toBe(true);

    // 5. Security: Drawer receives word_choices; guesser NEVER receives word_choices!
    const [{ choices }, p2LeakedChoices] = await Promise.all([
      hostChoicesPromise,
      p2SawSecretChoicePromise,
    ]);
    expect(choices.length).toBeGreaterThanOrEqual(2);
    expect(p2LeakedChoices).toBeNull();

    const chosenWord = choices[0]!;
    const selectRes = await emitAck<{ ok: boolean }>(host, 'select_word', {
      wordId: chosenWord.wordId,
    });
    expect(selectRes.ok).toBe(true);

    // Guessers receive ONLY masked underscores, never the secret word
    const p2Snapshot = await roundStartedP2Promise;
    expect(p2Snapshot.status).toBe('drawing');
    expect(JSON.stringify(p2Snapshot)).not.toContain(chosenWord.word);
    expect(p2Snapshot.wordHint).toContain('_');

    const likeUpdatedPromise = waitForEvent<{
      drawingId: string;
      roomId: string;
      totalLikes: number;
      userId: string;
      liked: boolean;
    }>(host, 'drawing:like_updated');
    const likePayload = {
      roomId: p2Snapshot.roomId,
      roomCode,
      playerId: join2.playerId,
      drawerPlayerId: hostPid,
      round: p2Snapshot.currentRound,
      turnIndex: p2Snapshot.turnIndex,
      drawingId: p2Snapshot.drawingId,
      liked: true,
    };
    const likeAck = await emitAck<{
      ok: boolean;
      liked?: boolean;
      totalLikes?: number;
      drawingId?: string;
    }>(p2, 'like_drawing', likePayload);
    expect(likeAck).toMatchObject({ ok: true, liked: true, totalLikes: 1, drawingId: p2Snapshot.drawingId });
    expect(await likeUpdatedPromise).toMatchObject({ totalLikes: 1, userId: join2.playerId, liked: true });

    const duplicateLike = await emitAck<{ ok: boolean; liked?: boolean; totalLikes?: number }>(p2, 'like_drawing', likePayload);
    expect(duplicateLike).toMatchObject({ ok: true, liked: true, totalLikes: 1 });
    const secondReaction = await emitAck<{ ok: boolean; error?: string; liked?: boolean; totalLikes?: number }>(p2, 'like_drawing', {
      ...likePayload,
      liked: false,
    });
    expect(secondReaction).toMatchObject({ ok: false, liked: true, totalLikes: 1 });
    const likeAgain = await emitAck<{ ok: boolean; liked?: boolean; totalLikes?: number }>(p2, 'like_drawing', likePayload);
    expect(likeAgain).toMatchObject({ ok: true, liked: true, totalLikes: 1 });

    const ownLike = await emitAck<{ ok: boolean; error?: string }>(host, 'like_drawing', {
      ...likePayload,
      playerId: hostPid,
    });
    expect(ownLike.ok).toBe(false);
    const crossRoomLike = await emitAck<{ ok: boolean; error?: string }>(p2, 'like_drawing', {
      ...likePayload,
      roomId: 'another-room',
    });
    expect(crossRoomLike.ok).toBe(false);

    // 6. Drawing enforcement & sync
    const p2DrawPromise = waitForEvent<{ action: string; stroke: { id: string } }>(
      p2,
      'drawing_update',
    );
    const hostStrokeAck = await emitAck<{ ok: boolean }>(host, 'draw_stroke', {
      id: 'stroke-1',
      tool: 'brush',
      color: '#D93829',
      size: 12,
      points: [
        { x: 100, y: 100 },
        { x: 250, y: 300 },
      ],
    });
    expect(hostStrokeAck.ok).toBe(true);
    const syncedStroke = await p2DrawPromise;
    expect(syncedStroke.action).toBe('stroke');
    expect(syncedStroke.stroke.id).toBe('stroke-1');

    // Non-drawer (p2) trying to draw MUST fail
    const badDraw = await emitAck<{ ok: boolean; error: string }>(p2, 'draw_stroke', {
      id: 'cheat-stroke',
      tool: 'pencil',
      color: '#000000',
      size: 4,
      points: [{ x: 10, y: 10 }],
    });
    expect(badDraw.ok).toBe(false);

    // Drawer trying to leak the secret word in chat MUST be blocked!
    const leakTry = await emitAck<{ ok: boolean; result: string }>(host, 'send_chat_message', {
      text: chosenWord.word,
    });
    expect(leakTry.ok).toBe(false);
    expect(leakTry.result).toBe('blocked_leak');

    // 7. Reconnect mid-round restores canvasHistory cleanly while hiding secret from guessers!
    p2.disconnect();
    await new Promise((r) => setTimeout(r, 80));
    const p2Reconnect = await connectClient();
    const restoredLikeStatePromise = waitForEvent<{
      drawingId: string;
      userId: string;
      liked: boolean;
      totalLikes: number;
    }>(p2Reconnect, 'drawing:like_state');
    const reconRes = await emitAck<{
      ok: boolean;
      reconnected: boolean;
      room: PublicRoomSnapshot;
    }>(p2Reconnect, 'reconnect_player', {
      roomCode,
      playerId: join2.playerId,
      nickname: 'Aparna',
    });
    expect(reconRes.ok).toBe(true);
    expect(reconRes.reconnected).toBe(true);
    expect(reconRes.room.canvasHistory.length).toBe(1);
    expect(JSON.stringify(reconRes.room)).not.toContain(chosenWord.word);
    expect(await restoredLikeStatePromise).toMatchObject({
      drawingId: p2Snapshot.drawingId,
      userId: join2.playerId,
      liked: true,
      totalLikes: 1,
    });

    // 8. Spam check on repeated identical messages
    const m1 = await emitAck<{ ok: boolean }>(p2Reconnect, 'submit_guess', { text: 'wrongguess' });
    expect(m1.ok).toBe(true);
    const m2 = await emitAck<{ ok: boolean; result: string }>(p2Reconnect, 'submit_guess', {
      text: 'wrongguess',
    });
    expect(m2.ok).toBe(false);
    expect(m2.result).toBe('blocked_spam');

    // 9. Correct guess -> alternative spelling accepted cleanly, awards 100 pts, advances turn to Aparna!
    const p2NextChoicesPromise = waitForEvent<{ choices: WordChoice[] }>(
      p2Reconnect,
      'word_choices',
    );
    const roundEndedPromise = waitForEvent<{ word: string; reason: string }>(host, 'round_ended');

    const guessText =
      chosenWord.word.toLowerCase() === 'fuchka' ? '  Phuchka! ' : chosenWord.word.toLowerCase();
    const correctAck = await emitAck<{ ok: boolean; result: string }>(
      p2Reconnect,
      'submit_guess',
      { text: guessText },
    );
    expect(correctAck.ok).toBe(true);
    expect(correctAck.result).toBe('correct');

    const roundEnd = await roundEndedPromise;
    expect(roundEnd.word).toBe(chosenWord.word);
    expect(roundEnd.reason).toBe('all_guessed');

    // Turn rotates to Player 2 (different drawer receives turn!)
    const nextTurnChoices = await p2NextChoicesPromise;
    expect(nextTurnChoices.choices.length).toBeGreaterThanOrEqual(2);
    // Secret word from turn 1 must NOT repeat in turn 2!
    expect(nextTurnChoices.choices.some((c) => c.word === chosenWord.word)).toBe(false);

    // Verify Host is still valid & earned drawer points
    const snap = bundle.gameManager.getRoomByCode(roomCode);
    const hostPlayer = snap?.players.find((p) => p.playerId === hostPid);
    const guesserPlayer = snap?.players.find((p) => p.playerId === join2.playerId);
    expect(hostPlayer?.score).toBe(35);
    expect(guesserPlayer?.score).toBe(124);

    const playerTwoTurn = nextTurnChoices.choices[0]!;
    const playerTwoDrawingPromise = waitForEvent<PublicRoomSnapshot>(host, 'round_started');
    expect((await emitAck<{ ok: boolean }>(p2Reconnect, 'select_word', { wordId: playerTwoTurn.wordId })).ok).toBe(true);
    const playerTwoDrawing = await playerTwoDrawingPromise;
    const dislikeBroadcast = new Promise<{ type: string; text: string; targetPlayerId?: string }>((resolve) => {
      const onMessage = (message: { type: string; text: string; targetPlayerId?: string }) => {
        if (message.type !== 'dislike') return;
        host.off('chat_message', onMessage);
        resolve(message);
      };
      host.on('chat_message', onMessage);
    });
    const dislikeAck = await emitAck<{
      ok: boolean;
      liked?: boolean;
      disliked?: boolean;
      totalDislikes?: number;
      message?: { type: string; text: string; targetPlayerId?: string };
    }>(host, 'like_drawing', {
      roomId: playerTwoDrawing.roomId,
      roomCode,
      playerId: hostPid,
      drawerPlayerId: join2.playerId,
      round: playerTwoDrawing.currentRound,
      turnIndex: playerTwoDrawing.turnIndex,
      drawingId: playerTwoDrawing.drawingId,
      liked: false,
    });
    expect(dislikeAck).toMatchObject({ ok: true, liked: false, disliked: true, totalDislikes: 1 });
    expect(dislikeAck.message).toMatchObject({ type: 'dislike', targetPlayerId: join2.playerId });
    expect(await dislikeBroadcast).toMatchObject({ type: 'dislike', targetPlayerId: join2.playerId });
  });

  it('matches public players automatically via play_public matchmaking', async () => {
    const a = await connectClient();
    const b = await connectClient();

    const r1 = await emitAck<{ ok: boolean; room: PublicRoomSnapshot; joinedExisting: boolean }>(
      a,
      'play_public',
      { nickname: 'Feluda', region: 'West Bengal' },
    );
    expect(r1.ok).toBe(true);
    expect(r1.joinedExisting).toBe(false);
    expect(r1.room.isPublic).toBe(true);

    const r2 = await emitAck<{ ok: boolean; room: PublicRoomSnapshot; joinedExisting: boolean }>(
      b,
      'play_public',
      { nickname: 'Topshe', region: 'West Bengal' },
    );
    expect(r2.ok).toBe(true);
    expect(r2.joinedExisting).toBe(true);
    expect(r2.room.roomCode).toBe(r1.room.roomCode);
    expect(r2.room.players.length).toBe(2);
  });

  it('reveals progressive letter hints, ends turn automatically on timer expiration, and supports kick/host transfer', async () => {
    const host = await connectClient();
    const p2 = await connectClient();
    const p3 = await connectClient();

    const createRes = await emitAck<{ ok: boolean; room: PublicRoomSnapshot; playerId: string }>(
      host,
      'create_room',
      { nickname: 'Uttam', isPublic: false, settings: { drawTime: 90, rounds: 3 } },
    );
    const roomCode = createRes.room.roomCode;
    const j2 = await emitAck<{ ok: boolean; playerId: string }>(p2, 'join_room', {
      roomCode,
      nickname: 'Suchitra',
    });
    await emitAck(p3, 'join_room', { roomCode, nickname: 'Bhanu' });

    // Host kicks p2 cleanly
    const kickedPromise = waitForEvent<{ reason: string }>(p2, 'kicked');
    const kickRes = await emitAck<{ ok: boolean }>(host, 'kick_player', {
      targetPlayerId: j2.playerId,
    });
    expect(kickRes.ok).toBe(true);
    await kickedPromise;

    // Start game with Host & p3 -> test timer expiration + hint updates
    const choicesPromise = waitForEvent<{ choices: WordChoice[] }>(host, 'word_choices');
    await emitAck(host, 'start_game');
    const { choices } = await choicesPromise;

    const hintsSeen: string[] = [];
    p3.on('hint_update', (h: { hint: string }) => hintsSeen.push(h.hint));
    const timeoutEndPromise = waitForEvent<{ word: string; reason: string }>(p3, 'round_ended', 5000);

    await emitAck(host, 'select_word', { wordId: choices[0]!.wordId });
    const roundEnded = await timeoutEndPromise;
    expect(roundEnded.reason).toBe('timeout');
    expect(roundEnded.word).toBe(choices[0]!.word);
    expect(hintsSeen.length).toBeGreaterThanOrEqual(1);
  });

  it('places link-joiners directly into an active drawing room with canvas history and supports live update_profile', async () => {
    const host = await connectClient();
    const p2 = await connectClient();

    const createRes = await emitAck<{ ok: boolean; room: PublicRoomSnapshot; playerId: string }>(
      host,
      'create_room',
      { nickname: 'Rohan', isPublic: false, settings: { drawTime: 90, rounds: 3 } },
    );
    expect(createRes.ok).toBe(true);
    const roomCode = createRes.room.roomCode;

    // Test live profile update in lobby before match starts
    const playerJoinedPromise = waitForEvent<{ room: PublicRoomSnapshot }>(host, 'player_joined');
    const join2 = await emitAck<{ ok: boolean; playerId: string }>(p2, 'join_room', {
      roomCode,
      nickname: 'Player_1234',
    });
    expect(join2.ok).toBe(true);
    await playerJoinedPromise;

    const p2ProfilePromise = waitForEvent<PublicRoomSnapshot>(host, 'room_updated');
    const profileAck = await emitAck<{ ok: boolean; room: PublicRoomSnapshot }>(p2, 'update_profile', {
      nickname: 'Ananya',
      avatar: { presetId: 'tiger', bgColor: '#2EC4B6' },
    });
    expect(profileAck.ok).toBe(true);
    const updatedSnap = await p2ProfilePromise;
    const updatedP2 = updatedSnap.players.find((p) => p.playerId === join2.playerId);
    expect(updatedP2?.nickname).toBe('Ananya');
    expect(updatedP2?.avatar.presetId).toBe('tiger');

    // Start game, choose word, and draw a stroke
    const choicesPromise = waitForEvent<{ choices: WordChoice[] }>(host, 'word_choices');
    await emitAck(host, 'start_game');
    const { choices } = await choicesPromise;
    const chosenWord = choices[0]!;
    await emitAck(host, 'select_word', { wordId: chosenWord.wordId });

    await emitAck(host, 'draw_stroke', {
      id: 'midgame-stroke-1',
      tool: 'pencil',
      color: '#14213D',
      size: 6,
      points: [
        { x: 40, y: 40 },
        { x: 180, y: 120 },
      ],
    });

    // Late joiner clicks invite link mid-game -> must land directly inside 'drawing' state!
    const linkJoiner = await connectClient();
    const join3 = await emitAck<{ ok: boolean; playerId: string; room: PublicRoomSnapshot }>(
      linkJoiner,
      'join_room',
      {
        roomCode,
        nickname: 'Player_9999',
      },
    );
    expect(join3.ok).toBe(true);
    expect(join3.room.status).toBe('drawing');
    expect(join3.room.canvasHistory.length).toBe(1);
    expect(join3.room.wordHint.length).toBeGreaterThan(0);
    expect(join3.room.timeLeft).toBeGreaterThan(0);
    expect(JSON.stringify(join3.room)).not.toContain(chosenWord.word);

    // Link joiner can customize name/avatar while already in the active game room!
    const lateProfileAck = await emitAck<{ ok: boolean; room: PublicRoomSnapshot }>(
      linkJoiner,
      'update_profile',
      { nickname: 'Sourav', avatar: { presetId: 'panda', bgColor: '#FFC83D' } },
    );
    expect(lateProfileAck.ok).toBe(true);
    const updatedLinkJoiner = lateProfileAck.room.players.find((p) => p.playerId === join3.playerId);
    expect(updatedLinkJoiner?.nickname).toBe('Sourav');
    expect(updatedLinkJoiner?.avatar.presetId).toBe('panda');
  });

  it('supports expanded room settings (players 20, rounds 10, drawTime 240, wordCount 5, hints 5) & game modes', async () => {
    const host = await connectClient();
    const p2 = await connectClient();

    const createRes = await emitAck<{ ok: boolean; room: PublicRoomSnapshot; playerId: string }>(
      host,
      'create_room',
      { nickname: 'HostPro', isPublic: false },
    );
    expect(createRes.ok).toBe(true);
    const roomCode = createRes.room.roomCode;
    await emitAck(p2, 'join_room', { roomCode, nickname: 'GuesserPro' });

    // Host configures max values: 20 players, 10 rounds, 240 drawTime, 5 word choices, 5 hints, combination mode
    const upd1 = await emitAck<{ ok: boolean; room: PublicRoomSnapshot }>(host, 'update_settings', {
      maxPlayers: 20,
      rounds: 10,
      drawTime: 240,
      wordChoices: 5,
      hintCount: 5,
      gameMode: 'combination',
      region: 'West Bengal',
    });
    expect(upd1.ok).toBe(true);
    expect(upd1.room.settings.maxPlayers).toBe(20);
    expect(upd1.room.settings.rounds).toBe(10);
    expect(upd1.room.settings.drawTime).toBe(240);
    expect(upd1.room.settings.wordChoices).toBe(5);
    expect(upd1.room.settings.hintCount).toBe(5);
    expect(upd1.room.settings.gameMode).toBe('combination');
    expect(upd1.room.totalRounds).toBe(10);

    // Start in combination mode -> drawer receives 5 paired "A + B" choices
    const comboChoicesPromise = waitForEvent<{ choices: WordChoice[] }>(host, 'word_choices');
    await emitAck(host, 'start_game');
    const comboChoices = await comboChoicesPromise;
    expect(comboChoices.choices.length).toBe(5);
    expect(comboChoices.choices[0]!.word).toContain(' + ');

    const roundStartPromise = waitForEvent<PublicRoomSnapshot>(p2, 'round_started');
    await emitAck(host, 'select_word', { wordId: comboChoices.choices[0]!.wordId });
    const roundStart = await roundStartPromise;
    expect(roundStart.wordHint).toContain('+');

    // Guesser can solve combination word without typing the '+' symbol
    const plainGuess = comboChoices.choices[0]!.word.replace(' + ', ' ');
    const guessAck = await emitAck<{ ok: boolean; result: string }>(p2, 'submit_guess', {
      text: plainGuess,
    });
    expect(guessAck.ok).toBe(true);
    expect(guessAck.result).toBe('correct');
  });

  it('conceals letters in hidden gameMode and reveals up to 5 hints in normal mode', async () => {
    const host = await connectClient();
    const p2 = await connectClient();

    const hiddenRoom = await emitAck<{ ok: boolean; room: PublicRoomSnapshot }>(host, 'create_room', {
      nickname: 'HiddenHost',
      isPublic: false,
      settings: { drawTime: 90, rounds: 2, gameMode: 'hidden', hintCount: 5 },
    });
    expect(hiddenRoom.ok).toBe(true);
    await emitAck(p2, 'join_room', { roomCode: hiddenRoom.room.roomCode, nickname: 'BlindGuesser' });

    const choicesP = waitForEvent<{ choices: WordChoice[] }>(host, 'word_choices');
    await emitAck(host, 'start_game');
    const { choices } = await choicesP;

    let hiddenHintsEmitted = 0;
    p2.on('hint_update', () => hiddenHintsEmitted++);
    const startedP = waitForEvent<PublicRoomSnapshot>(p2, 'round_started');
    const endedP = waitForEvent<{ reason: string }>(p2, 'round_ended', 5000);
    await emitAck(host, 'select_word', { wordId: choices[0]!.wordId });
    const snap = await startedP;
    expect(snap.wordHint).toBe('?');
    await endedP;
    expect(hiddenHintsEmitted).toBe(0);

    // Separate room with Normal mode + custom 12-char word + 5 hints -> verifies 5 reveals fire!
    const host2 = await connectClient();
    const g2 = await connectClient();
    const hintRoom = await emitAck<{ ok: boolean; room: PublicRoomSnapshot }>(host2, 'create_room', {
      nickname: 'HintHost',
      isPublic: false,
      settings: {
        drawTime: 90,
        rounds: 2,
        gameMode: 'normal',
        hintCount: 5,
        wordChoices: 2,
        customWords: ['Dakshinrayer Mandir', 'Shorshe Ilish Bhapa'],
        useCustomWordsOnly: true,
      },
    });
    expect(hintRoom.ok).toBe(true);
    await emitAck(g2, 'join_room', { roomCode: hintRoom.room.roomCode, nickname: 'HintGuesser' });

    const c2P = waitForEvent<{ choices: WordChoice[] }>(host2, 'word_choices');
    await emitAck(host2, 'start_game');
    const c2 = await c2P;

    const reveals: string[] = [];
    g2.on('hint_update', (payload: { hint: string }) => reveals.push(payload.hint));
    const end2P = waitForEvent<{ reason: string }>(g2, 'round_ended', 5000);
    await emitAck(host2, 'select_word', { wordId: c2.choices[0]!.wordId });
    await end2P;
    expect(reveals.length).toBe(5);
  });

  it('ticks live countdown timer during word selection (picking phase)', async () => {
    const host = await connectClient();
    const p2 = await connectClient();
    const created = await emitAck<{ ok: boolean; room: PublicRoomSnapshot }>(host, 'create_room', {
      nickname: 'TimerHost',
      isPublic: false,
    });
    expect(created.ok).toBe(true);
    await emitAck(p2, 'join_room', { roomCode: created.room.roomCode, nickname: 'TimerGuesser' });

    const pickingTicks: number[] = [];
    p2.on('timer_update', (payload: { timeLeft: number; status?: string }) => {
      if (payload.status === 'picking') {
        pickingTicks.push(payload.timeLeft);
      }
    });

    await emitAck(host, 'start_game');
    await new Promise((r) => setTimeout(r, 120));

    expect(pickingTicks.length).toBeGreaterThanOrEqual(2);
    expect(pickingTicks[0]!).toBeLessThan(8);
    expect(pickingTicks[1]!).toBeLessThan(pickingTicks[0]!);
  });

  it('broadcasts guesser username on correct guess and keeps too-close chat alert strictly private to the guesser', async () => {
    const drawer = await connectClient();
    const guesser = await connectClient();
    const bystander = await connectClient();

    const created = await emitAck<{ ok: boolean; room: PublicRoomSnapshot }>(drawer, 'create_room', {
      nickname: 'Anirban',
      isPublic: false,
      settings: {
        customWords: ['Rosogolla'],
        useCustomWordsOnly: true,
        rounds: 2,
        drawTime: 90,
      },
    });
    const roomCode = created.room.roomCode;
    await emitAck(guesser, 'join_room', { roomCode, nickname: 'Sourav' });
    await emitAck(bystander, 'join_room', { roomCode, nickname: 'Riya' });

    const guesserMsgs: Array<{ nickname: string; text: string; type: string }> = [];
    const bystanderMsgs: Array<{ nickname: string; text: string; type: string }> = [];
    guesser.on('chat_message', (m: { nickname: string; text: string; type: string }) => guesserMsgs.push(m));
    bystander.on('chat_message', (m: { nickname: string; text: string; type: string }) => bystanderMsgs.push(m));

    const choicesP = waitForEvent<{ choices: WordChoice[] }>(drawer, 'word_choices');
    await emitAck(drawer, 'start_game');
    const { choices } = await choicesP;

    const roundStartedP = waitForEvent(guesser, 'round_started');
    await emitAck(drawer, 'select_word', { wordId: choices[0]!.wordId });
    await roundStartedP;

    // 1. Guesser sends a near typo ("Rosogola") -> ONLY guesser receives private guess_close alert!
    const closeAck = await emitAck<{ ok: boolean; result: string }>(guesser, 'submit_guess', {
      text: 'Rosogola',
    });
    expect(closeAck.ok).toBe(true);
    expect(closeAck.result).toBe('close');

    await new Promise((r) => setTimeout(r, 40));
    const guesserClose = guesserMsgs.find((m) => m.type === 'guess_close');
    const bystanderClose = bystanderMsgs.find((m) => m.type === 'guess_close');
    expect(guesserClose).toBeDefined();
    expect(guesserClose?.text).toContain('too close');
    expect(bystanderClose).toBeUndefined();

    // 2. Guesser submits exact match -> broadcast shows guesser's actual username ("Sourav guessed the word!")
    const correctAck = await emitAck<{ ok: boolean; result: string }>(guesser, 'submit_guess', {
      text: 'Rosogolla',
    });
    expect(correctAck.ok).toBe(true);
    expect(correctAck.result).toBe('correct');

    await new Promise((r) => setTimeout(r, 40));
    const correctMsgForBystander = bystanderMsgs.find((m) => m.type === 'correct');
    expect(correctMsgForBystander).toBeDefined();
    expect(correctMsgForBystander?.nickname).toBe('Sourav');
    expect(correctMsgForBystander?.text).toContain('Sourav guessed the word!');
  });
});
