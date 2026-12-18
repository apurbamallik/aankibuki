import { io, type Socket } from 'socket.io-client';
import {
  BACKEND_MISSING_CODE,
  getBackendBaseUrl,
  getConfiguredExternalBackendUrl,
  probeBackendStatus,
} from './serverConfig';

let socketInstance: Socket | null = null;
let socketOrigin = '';

export function getSocket(): Socket {
  const baseUrl = getBackendBaseUrl();
  if (!socketInstance || socketOrigin !== baseUrl) {
    if (socketInstance) {
      socketInstance.disconnect();
    }
    socketOrigin = baseUrl;
    socketInstance = io(baseUrl, {
      transports: ['polling', 'websocket'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 4000,
      timeout: 25_000,
    });
  }
  return socketInstance;
}

export function resetSocketConnection(): Socket {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    socketOrigin = '';
  }
  return getSocket();
}

async function ensureSocketConnected(socket: Socket, maxWaitMs = 60_000): Promise<void> {
  if (socket.connected) return;

  const base = getBackendBaseUrl();
  const hasExternal = Boolean(getConfiguredExternalBackendUrl());

  // Ping /api/health immediately so sleeping free-tier backends (Render) wake up quickly
  let healthPromise = probeBackendStatus(base, 5000);

  if (!socket.active) {
    socket.connect();
  }

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    let errCount = 0;

    const wakeTimer = setInterval(() => {
      if (!settled && !socket.connected) {
        healthPromise = probeBackendStatus(base, 4500);
      }
    }, 5000);

    const cleanup = () => {
      clearTimeout(timer);
      clearInterval(wakeTimer);
      socket.off('connect', onConnect);
      socket.off('connect_error', onConnectError);
    };

    const failWith = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(message));
    };

    const onConnect = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const onConnectError = (err: Error) => {
      errCount++;
      void healthPromise.then((status) => {
        if (settled) return;
        if (!hasExternal && status === 'missing' && errCount >= 2) {
          failWith(BACKEND_MISSING_CODE);
          return;
        }
        if (errCount >= 20) {
          failWith(`Unable to reach game server (${err.message}). Please try again.`);
        }
      });
    };

    const timer = setTimeout(() => {
      failWith('Game server is waking up (Render free tier). Please tap Create Room again.');
    }, maxWaitMs);

    socket.on('connect', onConnect);
    socket.on('connect_error', onConnectError);
  });
}

export async function emitWithAck<T extends Record<string, unknown>>(
  event: string,
  payload: unknown = {},
  timeoutMs = 15_000,
): Promise<T> {
  const socket = getSocket();
  await ensureSocketConnected(socket, 60_000);

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Server took too long to respond (${event}). Please retry.`));
    }, timeoutMs);

    socket.emit(event, payload, (response: T) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}
