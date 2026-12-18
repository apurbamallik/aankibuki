import type { ChatMessage } from '../types';
import type { SqliteChatRow, SqliteGameRow } from './sqlite.worker';

export interface LocalSqliteStats {
  ready: boolean;
  chatCount: number;
  gamesCount: number;
  engine: 'sqlite-wasm' | 'memory-fallback';
}

interface PendingRpc {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
}

/**
 * Zero-lag on-device phone SQLite manager.
 * Runs all SQLite WASM & IndexedDB persistence inside a background Web Worker,
 * batching rapid chat messages so UI rendering, typing, and canvas drawing never freeze.
 */
class LocalPhoneSqlite {
  private worker: Worker | null = null;
  private reqSeq = 1;
  private pendingRpc = new Map<number, PendingRpc>();
  private chatQueue: SqliteChatRow[] = [];
  private batchTimer: ReturnType<typeof setTimeout> | null = null;
  private initStarted = false;
  private fallbackChatByRoom = new Map<string, ChatMessage[]>();

  init(): void {
    if (this.initStarted || typeof window === 'undefined' || typeof Worker === 'undefined') {
      return;
    }
    this.initStarted = true;
    try {
      const w = new Worker(new URL('./sqlite.worker.ts', import.meta.url), {
        type: 'module',
      });
      w.onmessage = (ev: MessageEvent<{ reqId: number; ok: boolean; result?: unknown; error?: string }>) => {
        const { reqId, ok, result, error } = ev.data;
        const entry = this.pendingRpc.get(reqId);
        if (!entry) return;
        this.pendingRpc.delete(reqId);
        if (ok) entry.resolve(result);
        else entry.reject(new Error(error ?? 'SQLite error'));
      };
      w.onerror = () => {
        this.worker = null;
      };
      this.worker = w;

      window.addEventListener('pagehide', () => {
        this.flushChatBatch();
        this.postFireAndForget({ type: 'FLUSH' });
      });

      this.postFireAndForget({ type: 'INIT' });
    } catch {
      this.worker = null;
    }
  }

  private callWorker<T>(payload: Record<string, unknown>): Promise<T> {
    this.init();
    const w = this.worker;
    if (!w) return Promise.reject(new Error('Worker unavailable'));
    const reqId = this.reqSeq++;
    return new Promise<T>((resolve, reject) => {
      this.pendingRpc.set(reqId, {
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      w.postMessage({ ...payload, reqId });
    });
  }

  private postFireAndForget(payload: Record<string, unknown>): void {
    this.init();
    const w = this.worker;
    if (!w) return;
    const reqId = this.reqSeq++;
    w.postMessage({ ...payload, reqId });
  }

  /**
   * Non-blocking chat append: batches messages across frames (~80ms) before
   * sending one compact batch to the Web Worker SQLite transaction queue.
   */
  enqueueChat(roomCode: string, msg: ChatMessage): void {
    if (!roomCode) return;
    const code = roomCode.toUpperCase();

    const list = this.fallbackChatByRoom.get(code) ?? [];
    if (!list.some((m) => m.id === msg.id)) {
      list.push(msg);
      if (list.length > 200) list.splice(0, list.length - 200);
      this.fallbackChatByRoom.set(code, list);
    }

    this.init();
    if (!this.worker) return;

    this.chatQueue.push({
      id: msg.id,
      roomCode: code,
      playerId: msg.playerId,
      nickname: msg.nickname,
      text: msg.text,
      type: msg.type,
      targetPlayerId: msg.targetPlayerId,
      createdAt: msg.createdAt,
    });

    if (this.chatQueue.length >= 25) {
      this.flushChatBatch();
      return;
    }

    if (!this.batchTimer) {
      this.batchTimer = setTimeout(() => {
        this.batchTimer = null;
        this.flushChatBatch();
      }, 80);
    }
  }

  flushChatBatch(): void {
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }
    if (this.chatQueue.length === 0 || !this.worker) return;
    const batch = this.chatQueue;
    this.chatQueue = [];
    this.postFireAndForget({ type: 'APPEND_CHATS', rows: batch });
  }

  async getRoomChat(roomCode: string, limit = 150): Promise<ChatMessage[]> {
    const code = roomCode.toUpperCase();
    this.flushChatBatch();
    if (!this.worker) {
      return [...(this.fallbackChatByRoom.get(code) ?? [])].slice(-limit);
    }
    try {
      const rows = await this.callWorker<SqliteChatRow[]>({
        type: 'GET_ROOM_CHAT',
        roomCode: code,
        limit,
      });
      return rows.map((r) => ({
        id: r.id,
        playerId: r.playerId,
        nickname: r.nickname,
        text: r.text,
        type: r.type,
        targetPlayerId: r.targetPlayerId,
        createdAt: r.createdAt,
      }));
    } catch {
      return [...(this.fallbackChatByRoom.get(code) ?? [])].slice(-limit);
    }
  }

  saveLocalGame(game: SqliteGameRow): void {
    this.postFireAndForget({ type: 'SAVE_GAME', game });
  }

  async clearChat(roomCode?: string): Promise<void> {
    if (roomCode) {
      this.fallbackChatByRoom.delete(roomCode.toUpperCase());
      this.chatQueue = this.chatQueue.filter((c) => c.roomCode !== roomCode.toUpperCase());
    } else {
      this.fallbackChatByRoom.clear();
      this.chatQueue = [];
    }
    if (!this.worker) return;
    await this.callWorker({
      type: 'CLEAR_CHAT',
      ...(roomCode ? { roomCode: roomCode.toUpperCase() } : {}),
    });
  }

  async getStorageStats(): Promise<LocalSqliteStats> {
    this.flushChatBatch();
    if (!this.worker) {
      let count = 0;
      for (const list of this.fallbackChatByRoom.values()) count += list.length;
      return { ready: false, chatCount: count, gamesCount: 0, engine: 'memory-fallback' };
    }
    try {
      return await this.callWorker<LocalSqliteStats>({ type: 'GET_STATS' });
    } catch {
      return { ready: false, chatCount: 0, gamesCount: 0, engine: 'memory-fallback' };
    }
  }
}

export const localSqlite = new LocalPhoneSqlite();
