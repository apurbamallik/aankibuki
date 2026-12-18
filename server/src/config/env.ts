import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

export const env = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  clientUrl: process.env.CLIENT_URL ?? 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI?.trim() ?? '',
  redisUrl: process.env.REDIS_URL?.trim() ?? '',
  adminUsername: process.env.ADMIN_USERNAME?.trim() || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD?.trim() || 'aankibuki-admin-2026',
  jwtSecret: process.env.JWT_SECRET?.trim() || 'aankibuki-dev-jwt-secret-change-me',
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() ?? '',
  openaiApiKey: process.env.OPENAI_API_KEY?.trim() ?? '',
  wordCooldownMinutes: Number(process.env.WORD_COOLDOWN_MINUTES ?? 45),
  playerWordHistoryLimit: Number(process.env.PLAYER_WORD_HISTORY_LIMIT ?? 120),
  enableWordScheduler: (process.env.ENABLE_WORD_SCHEDULER ?? 'true').toLowerCase() !== 'false',
};
