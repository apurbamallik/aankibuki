import type { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { GameManager, RoomSettingsSchema } from '../game/GameManager.js';
import type { DrawTool, PlayerAvatar } from '../types.js';

const AvatarPayloadSchema = z
  .object({
    presetId: z.string().max(24).optional(),
    bgColor: z.string().max(16).optional(),
    accentColor: z.string().max(16).optional(),
    accessory: z.string().max(24).optional(),
  })
  .optional();

const CreateRoomSchema = z.object({
  playerId: z.string().max(64).optional(),
  nickname: z.string().min(1).max(32),
  avatar: AvatarPayloadSchema,
  isPublic: z.boolean().optional(),
  settings: RoomSettingsSchema.partial().optional(),
});

const JoinRoomSchema = z.object({
  roomCode: z.string().min(3).max(12),
  playerId: z.string().max(64).optional(),
  nickname: z.string().min(1).max(32),
  avatar: AvatarPayloadSchema,
  asSpectator: z.boolean().optional(),
});

const DrawingLikeContextSchema = z.object({
  roomId: z.string().max(64).optional(),
  roomCode: z.string().max(12).optional(),
  playerId: z.string().max(64).optional(),
  drawerPlayerId: z.string().max(64).nullable().optional(),
  round: z.number().int().nonnegative().optional(),
  turnIndex: z.number().int().nonnegative().optional(),
  drawingId: z.string().max(200).optional(),
  liked: z.boolean().optional(),
}).partial();

const PlayPublicSchema = z.object({
  playerId: z.string().max(64).optional(),
  nickname: z.string().min(1).max(32),
  avatar: AvatarPayloadSchema,
  region: z.enum(['West Bengal', 'Bangladesh', 'Both']).optional(),
});

const StrokeSchema = z.object({
  id: z.string().max(64).default(''),
  groupId: z.string().max(64).optional(),
  tool: z.enum(['pencil', 'brush', 'eraser', 'fill']),
  color: z.string().max(24),
  size: z.number().min(1).max(64),
  points: z
    .array(
      z.object({
        x: z.number(),
        y: z.number(),
      }),
    )
    .min(1)
    .max(2500),
});

type AckCallback = (res: Record<string, unknown>) => void;

function replyAck(ack: unknown, payload: Record<string, unknown>): void {
  if (typeof ack === 'function') {
    (ack as AckCallback)(payload);
  }
}

async function joinSocketRoomExclusive(socket: Socket, targetRoomId: string): Promise<void> {
  for (const r of socket.rooms) {
    if (r !== socket.id && r !== targetRoomId) {
      await socket.leave(r);
    }
  }
  if (!socket.rooms.has(targetRoomId)) {
    await socket.join(targetRoomId);
  }
}

export function registerSocketHandlers(io: Server, gameManager: GameManager): void {
  gameManager.attachIo(io);

  io.on('connection', (socket: Socket) => {
    gameManager.registerConnection(socket.id);

    socket.on('create_room', async (raw: unknown, ack?: unknown) => {
      try {
        const parsed = CreateRoomSchema.safeParse(raw);
        if (!parsed.success) {
          const err = 'Invalid room creation payload';
          replyAck(ack, { ok: false, error: err });
          socket.emit('error_event', { error: err });
          return;
        }

        const res = gameManager.createRoom({
          socketId: socket.id,
          playerId: parsed.data.playerId,
          nickname: parsed.data.nickname,
          avatar: parsed.data.avatar as Partial<PlayerAvatar> | undefined,
          isPublic: parsed.data.isPublic,
          settings: parsed.data.settings,
        });

        await joinSocketRoomExclusive(socket, res.room.roomId);
        const payload = { ok: true, room: res.room, playerId: res.playerId };
        replyAck(ack, payload);
        socket.emit('room_created', payload);
        io.emit('online_count', { onlinePlayers: gameManager.getOnlineCount() });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to create room';
        replyAck(ack, { ok: false, error: msg });
        socket.emit('error_event', { error: msg });
      }
    });

    socket.on('play_public', async (raw: unknown, ack?: unknown) => {
      try {
        const parsed = PlayPublicSchema.safeParse(raw);
        if (!parsed.success) {
          replyAck(ack, { ok: false, error: 'Invalid matchmaking payload' });
          return;
        }

        const res = gameManager.joinPublicMatchmaking({
          socketId: socket.id,
          playerId: parsed.data.playerId,
          nickname: parsed.data.nickname,
          avatar: parsed.data.avatar as Partial<PlayerAvatar> | undefined,
          region: parsed.data.region,
        });

        await joinSocketRoomExclusive(socket, res.room.roomId);
        const joinedPlayer = res.room.players.find((p) => p.playerId === res.playerId);

        if (res.joinedExisting) {
          socket.to(res.room.roomId).emit('player_joined', {
            player: joinedPlayer,
            room: res.room,
          });
        } else {
          socket.emit('room_created', { ok: true, room: res.room, playerId: res.playerId });
        }

        replyAck(ack, { ok: true, room: res.room, playerId: res.playerId, joinedExisting: res.joinedExisting });
        io.emit('online_count', { onlinePlayers: gameManager.getOnlineCount() });
        void gameManager.getDrawingLikeState(socket.id)
          .then((state) => { if (state) socket.emit('drawing:like_state', state); })
          .catch((error: unknown) => console.warn('[DrawingLike] Could not restore like state:', error));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Matchmaking failed';
        replyAck(ack, { ok: false, error: msg });
      }
    });

    const handleJoinOrReconnect = async (raw: unknown, ack?: unknown) => {
      const parsed = JoinRoomSchema.safeParse(raw);
      if (!parsed.success) {
        const err = 'Invalid join room payload';
        replyAck(ack, { ok: false, error: err });
        socket.emit('error_event', { error: err });
        return;
      }

      const res = gameManager.joinRoom({
        socketId: socket.id,
        roomCode: parsed.data.roomCode,
        playerId: parsed.data.playerId,
        nickname: parsed.data.nickname,
        avatar: parsed.data.avatar as Partial<PlayerAvatar> | undefined,
        asSpectator: parsed.data.asSpectator,
      });

      if (!res.ok || !res.room || !res.playerId) {
        replyAck(ack, { ok: false, error: res.error ?? 'Unable to join room' });
        socket.emit('error_event', { error: res.error ?? 'Unable to join room' });
        return;
      }

      await joinSocketRoomExclusive(socket, res.room.roomId);
      const joinedPlayer = res.room.players.find((p) => p.playerId === res.playerId);

      if (res.reconnected) {
        io.to(res.room.roomId).emit('room_updated', res.room);
      } else {
        socket.to(res.room.roomId).emit('player_joined', {
          player: joinedPlayer,
          room: res.room,
        });
      }

      if (res.drawerSecret) {
        socket.emit('drawer_secret_word', res.drawerSecret);
      }
      if (res.pendingChoices) {
        socket.emit('word_choices', {
          choices: res.pendingChoices,
          pickTimeoutSeconds: res.room.timeLeft,
        });
      }

      replyAck(ack, {
        ok: true,
        room: res.room,
        playerId: res.playerId,
        reconnected: res.reconnected,
      });
      void gameManager.getDrawingLikeState(socket.id)
        .then((state) => { if (state) socket.emit('drawing:like_state', state); })
        .catch((error: unknown) => console.warn('[DrawingLike] Could not restore like state:', error));
    };

    socket.on('join_room', handleJoinOrReconnect);
    socket.on('reconnect_player', handleJoinOrReconnect);

    socket.on('leave_room', async (_raw: unknown, ack?: unknown) => {
      gameManager.leaveBySocket(socket.id);
      for (const r of socket.rooms) {
        if (r !== socket.id) await socket.leave(r);
      }
      replyAck(ack, { ok: true });
    });

    socket.on('player_ready', (raw: unknown, ack?: unknown) => {
      const ready =
        typeof raw === 'object' && raw !== null && 'ready' in raw && typeof raw.ready === 'boolean'
          ? raw.ready
          : undefined;
      const snap = gameManager.toggleReady(socket.id, ready);
      replyAck(ack, snap ? { ok: true, room: snap } : { ok: false, error: 'Not in a room' });
    });

    socket.on('update_profile', (raw: unknown, ack?: unknown) => {
      const nickname =
        typeof raw === 'object' && raw !== null && 'nickname' in raw && typeof raw.nickname === 'string'
          ? raw.nickname
          : undefined;
      const avatarRaw =
        typeof raw === 'object' && raw !== null && 'avatar' in raw
          ? AvatarPayloadSchema.safeParse(raw.avatar)
          : null;
      const snap = gameManager.updateProfile(socket.id, {
        nickname,
        avatar: avatarRaw && avatarRaw.success ? (avatarRaw.data as Partial<PlayerAvatar>) : undefined,
      });
      replyAck(ack, snap ? { ok: true, room: snap } : { ok: false, error: 'Not in a room' });
    });

    socket.on('set_room_visibility', (raw: unknown, ack?: unknown) => {
      if (typeof raw !== 'boolean') {
        replyAck(ack, { ok: false, error: 'Invalid room visibility' });
        return;
      }
      const res = gameManager.setRoomVisibility(socket.id, raw);
      replyAck(ack, res);
      if (!res.ok) socket.emit('error_event', { error: res.error });
    });

    socket.on('update_settings', (raw: unknown, ack?: unknown) => {
      if (typeof raw !== 'object' || raw === null) {
        replyAck(ack, { ok: false, error: 'Invalid settings object' });
        return;
      }
      const res = gameManager.updateSettings(socket.id, raw as Record<string, unknown>);
      replyAck(ack, res);
      if (!res.ok) socket.emit('error_event', { error: res.error });
    });

    socket.on('kick_player', (raw: unknown, ack?: unknown) => {
      const targetPlayerId =
        typeof raw === 'object' &&
        raw !== null &&
        'targetPlayerId' in raw &&
        typeof raw.targetPlayerId === 'string'
          ? raw.targetPlayerId
          : '';
      const res = gameManager.kickPlayer(socket.id, targetPlayerId);
      replyAck(ack, res);
      if (!res.ok) socket.emit('error_event', { error: res.error });
    });

    socket.on('start_game', (_raw: unknown, ack?: unknown) => {
      const res = gameManager.startGame(socket.id);
      replyAck(ack, res);
      if (!res.ok) socket.emit('error_event', { error: res.error });
    });

    socket.on('play_again', (_raw: unknown, ack?: unknown) => {
      const res = gameManager.playAgain(socket.id);
      replyAck(ack, res);
      if (!res.ok) socket.emit('error_event', { error: res.error });
    });

    socket.on('select_word', (raw: unknown, ack?: unknown) => {
      const val =
        typeof raw === 'string'
          ? raw
          : typeof raw === 'object' && raw !== null
            ? ('wordId' in raw && typeof raw.wordId === 'string'
                ? raw.wordId
                : 'word' in raw && typeof raw.word === 'string'
                  ? raw.word
                  : '')
            : '';
      const res = gameManager.selectWord(socket.id, val);
      replyAck(ack, res);
      if (!res.ok) socket.emit('error_event', { error: res.error });
    });

    socket.on('draw_stroke', (raw: unknown, ack?: unknown) => {
      const parsed = StrokeSchema.safeParse(raw);
      if (!parsed.success) {
        replyAck(ack, { ok: false, error: 'Invalid drawing stroke' });
        return;
      }
      const res = gameManager.handleDrawStroke(socket.id, {
        ...parsed.data,
        tool: parsed.data.tool as DrawTool,
      });
      replyAck(ack, res);
    });

    socket.on('undo_stroke', (_raw: unknown, ack?: unknown) => {
      const res = gameManager.handleUndoStroke(socket.id);
      replyAck(ack, res);
    });

    socket.on('clear_canvas', (_raw: unknown, ack?: unknown) => {
      const res = gameManager.handleClearCanvas(socket.id);
      replyAck(ack, res);
    });

    const handleChatOrGuess = (raw: unknown, ack?: unknown) => {
      const text =
        typeof raw === 'string'
          ? raw
          : typeof raw === 'object' && raw !== null && 'text' in raw && typeof raw.text === 'string'
            ? raw.text
            : typeof raw === 'object' && raw !== null && 'guess' in raw && typeof raw.guess === 'string'
              ? raw.guess
              : '';
      const res = gameManager.handleGuessOrChat(socket.id, text);
      replyAck(ack, res);
    };

    socket.on('submit_guess', handleChatOrGuess);
    socket.on('send_chat_message', handleChatOrGuess);

    socket.on('like_drawing', async (raw: unknown, ack?: unknown) => {
      const details = DrawingLikeContextSchema.safeParse(raw ?? {});
      if (!details.success) {
        replyAck(ack, { ok: false, error: 'Invalid like details' });
        return;
      }
      replyAck(ack, await gameManager.likeDrawing(socket.id, details.data));
    });

    socket.on('send_reaction', async (raw: unknown, ack?: unknown) => {
      const emoji =
        typeof raw === 'object' && raw !== null && 'emoji' in raw && typeof raw.emoji === 'string'
          ? raw.emoji
          : '';
      if (emoji === '👍') {
        const details = DrawingLikeContextSchema.safeParse(raw ?? {});
        if (!details.success) {
          replyAck(ack, { ok: false, error: 'Invalid like details' });
          return;
        }
        replyAck(ack, await gameManager.likeDrawing(socket.id, details.data));
        return;
      }
      const ok = Boolean(emoji) && gameManager.sendReaction(socket.id, emoji);
      replyAck(ack, { ok });
    });

    socket.on('disconnect', () => {
      gameManager.handleSocketDisconnect(socket.id);
      io.emit('online_count', { onlinePlayers: gameManager.getOnlineCount() });
    });
  });
}
