import fs from 'node:fs';
import { createServer, type Server as HttpServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAdapter } from '@socket.io/redis-adapter';
import cors from 'cors';
import express, { type Express } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { Server as SocketServer } from 'socket.io';
import { getRedisClient, isRedisReady } from './config/db.js';
import { env } from './config/env.js';
import { GameManager, GameManagerOptions } from './game/GameManager.js';
import { createAdminRouter } from './routes/adminRoutes.js';
import { createPublicRouter } from './routes/publicRoutes.js';
import { registerSocketHandlers } from './sockets/socketHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface AppServerBundle {
  app: Express;
  httpServer: HttpServer;
  io: SocketServer;
  gameManager: GameManager;
  closeAll: () => Promise<void>;
}

export function createAppServer(options?: {
  gameManagerOptions?: GameManagerOptions;
  disableRateLimit?: boolean;
}): AppServerBundle {
  const app = express();
  const httpServer = createServer(app);
  const gm = new GameManager(options?.gameManagerOptions);

  const allowedOrigins = env.clientUrl
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  const corsOriginHandler = (
    origin: string | undefined,
    cb: (err: Error | null, allow?: boolean) => void,
  ) => {
    if (!origin) return cb(null, true);
    if (
      allowedOrigins.includes('*') ||
      allowedOrigins.includes(origin) ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:')
    ) {
      return cb(null, true);
    }
    return cb(null, true);
  };

  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: corsOriginHandler,
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '1mb' }));

  if (!options?.disableRateLimit) {
    app.use(
      '/api',
      rateLimit({
        windowMs: 60_000,
        limit: 180,
        standardHeaders: true,
        legacyHeaders: false,
      }),
    );
  }

  app.use('/api', createPublicRouter(gm));
  app.use('/api/admin', createAdminRouter(gm));

  // Serve built client bundle in single-origin production deployments if present
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  const io = new SocketServer(httpServer, {
    cors: {
      origin: corsOriginHandler,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    allowEIO3: true,
    pingTimeout: 25_000,
    pingInterval: 10_000,
    maxHttpBufferSize: 1e6,
  });

  if (isRedisReady()) {
    const pub = getRedisClient();
    if (pub) {
      try {
        const sub = pub.duplicate();
        io.adapter(createAdapter(pub, sub));
        console.log('[Socket.IO] Redis pub/sub adapter enabled');
      } catch (err) {
        console.warn('[Socket.IO] Redis adapter skipped:', err instanceof Error ? err.message : String(err));
      }
    }
  }

  registerSocketHandlers(io, gm);

  const closeAll = async () => {
    gm.disposeAll();
    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });
    if (httpServer.listening) {
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
      });
    }
  };

  return { app, httpServer, io, gameManager: gm, closeAll };
}
