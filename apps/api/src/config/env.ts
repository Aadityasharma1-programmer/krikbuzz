import dotenv from 'dotenv';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  jwtSecret: process.env.JWT_SECRET || randomBytes(32).toString('hex'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  adminEmail: (process.env.ADMIN_EMAIL || 'admin@krikbuzz.live').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@Krikbuzz2026',
  dbProvider: (process.env.DB_PROVIDER || 'sqlite') as 'sqlite' | 'postgres',
  sqlitePath: process.env.SQLITE_PATH || path.resolve(process.cwd(), 'data/krikbuzz.db'),
  databaseUrl: process.env.DATABASE_URL || '',
  redisUrl: process.env.REDIS_URL || '',
  demoMatchId: process.env.DEMO_MATCH_ID || 'demo',
  ballIntervalMs: Math.max(500, Number(process.env.BALL_INTERVAL_MS || 2500)),
  autoStartSimulator: process.env.AUTO_START_SIMULATOR !== 'false',
  openRouterApiKey: process.env.OPENROUTER_API_KEY || '',
  openRouterModel: process.env.OPENROUTER_MODEL || 'google/gemini-3.1-flash-lite',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
};

export const activeAiProvider: 'openrouter' | 'gemini' | 'fallback' =
  config.openRouterApiKey || config.geminiApiKey.startsWith('sk-or-')
    ? 'openrouter'
    : config.geminiApiKey
      ? 'gemini'
      : 'fallback';

export const activeAiModel =
  activeAiProvider === 'openrouter'
    ? config.openRouterModel
    : activeAiProvider === 'gemini'
      ? config.geminiModel
      : 'deterministic-fallback';
