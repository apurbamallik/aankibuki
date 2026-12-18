import { io, type Socket } from 'socket.io-client';

const ENV_SOCKET_URL = (
  (import.meta.env.VITE_SOCKET_URL as string | undefined) ||
  (import.meta.env.VITE_API_URL as string | undefined) ||
  ''
).replace(/\/$/, '');

let socketInstance: Socket | null = null;

export function getSocketBaseUrl(): string {
  if (ENV_SOCKET_URL) return ENV_SOCKET_URL;
  return typeof window !== 'undefined' ? window.location.origin : '';
}

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(getSocketBaseUrl(), {
      transports: ['polling', 'websocket'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 4000,
      timeout: 20_000,
    });
  }
  return socketInstance;
}

async function ensureSocketConnected(socket: Socket, maxWaitMs = 22_000): Promise<void> {
  if (socket.connected) return;

  const base = getSocketBaseUrl();
  if (base && typeof fetch === 'function') {
    // Wake sleeping backend servers (e.g. Render free tier) while establishing Socket.IO handshake
    void fetch(`${base}/api/health`, { mode: 'cors', cache: 'no-store' }).catch(() => undefined);
  }

  if (!socket.active) {
    socket.connect();
  }

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    let errCount = 0;

    const cleanup = () => {
      clearTimeout(timer);
      socket.off('connect', onConnect);
      socket.off('connect_error', onConnectError);
    };

    const onConnect = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const onConnectError = (err: Error) => {
      errCount++;
      // If hosted on a static domain like vercel.app without VITE_SOCKET_URL configured, fail fast with a clear setup hint
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      const noExternalUrl = !ENV_SOCKET_URL && (host.endsWith('.vercel.app') || host.endsWith('.netlify.app'));
      if (noExternalUrl && errCount >= 2) {
        if (settled) return;
        settled = true;
        cleanup();
        reject(
          new Error(
            'Multiplayer server URL missing. Set VITE_SOCKET_URL in deployment env or deploy full-stack on Render.',
          ),
        );
      }
      if (errCount >= 6) {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error(`Unable to connect to game server (${err.message}). Please try again.`));
      }
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Game server is waking up or unreachable. Please tap Create Room again in a few seconds.'));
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
  await ensureSocketConnected(socket, 22_000);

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
