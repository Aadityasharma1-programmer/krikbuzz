import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { PREDICTION_BUCKETS, type MatchSummary } from '@krikbuzz/shared';
import { activeAiModel, activeAiProvider, config } from './config/env.js';
import type { AppDatabase } from './services/db.js';
import type { EventBus } from './services/eventBus.js';
import type { MatchSimulator } from './modules/simulator/matchSimulator.js';
import type { RealtimeGateway } from './websocket/wsServer.js';
import { requireAdmin, requireAuth, signToken } from './middleware/auth.js';
import { answerMatchQuestion, moderateChatMessage } from './modules/ai/aiService.js';

export interface AppDependencies {
  db: AppDatabase;
  eventBus: EventBus;
  simulator: MatchSimulator;
  getGateway: () => RealtimeGateway | null;
}

const signupSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const predictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(20),
  bucket: z.enum(PREDICTION_BUCKETS as unknown as ['0-5', '6-10', '11+']),
});

const chatSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty').max(300, 'Message must be 300 characters or fewer'),
});

const askSchema = z.object({
  question: z.string().trim().min(2, 'Please ask a question').max(300, 'Question is too long'),
});

const simulateSchema = z
  .object({
    action: z.enum(['ball', 'start', 'stop', 'reset']).optional(),
    intervalMs: z.number().int().min(500).max(15000).optional(),
  })
  .optional();

function toMatchSummary(sim: MatchSimulator, db: AppDatabase): MatchSummary {
  const row = db.getMatch(sim.matchId);
  return {
    id: sim.matchId,
    name: row?.name ?? 'Mumbai Mavericks vs Chennai Comets',
    teamA: row?.teamA ?? 'Mumbai Mavericks',
    teamB: row?.teamB ?? 'Chennai Comets',
    status: sim.getStatus(),
    currentInnings: sim.getCurrentInnings().number,
    lastSeq: sim.getLastSeq(),
    score: sim.getSnapshot(),
    simulatorRunning: sim.isRunning(),
    intervalMs: sim.getIntervalMs(),
  };
}

export function createApp({ db, eventBus, simulator, getGateway }: AppDependencies) {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (config.corsOrigin.includes('*') || config.corsOrigin.includes(origin) || config.nodeEnv === 'development') {
          return cb(null, true);
        }
        return cb(null, true);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '32kb' }));

  const authLimiter = rateLimit({
    windowMs: 60_000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again shortly.' },
  });

  // ---- Health Check ----
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // ---- Authentication ----
  app.post('/api/auth/signup', authLimiter, async (req: Request, res: Response) => {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup data' });
      return;
    }
    const { name, email, password } = parsed.data;
    const existing = db.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = db.createUser(name, email, passwordHash, 'fan');
    const token = signToken({ id: user.id, name: user.name, email: user.email, role: user.role });
    res.status(201).json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  });

  app.post('/api/auth/login', authLimiter, async (req: Request, res: Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login credentials' });
      return;
    }
    const { email, password } = parsed.data;
    const user = db.findUserByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      res.status(401).json({ error: 'Wrong email or password.' });
      return;
    }
    const token = signToken({ id: user.id, name: user.name, email: user.email, role: user.role });
    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  });

  app.get('/api/auth/me', requireAuth, (req: Request, res: Response) => {
    const user = db.findUserById(req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt },
    });
  });

  // ---- Matches ----
  app.get('/api/matches', (_req: Request, res: Response) => {
    res.json({ matches: [toMatchSummary(simulator, db)] });
  });

  // Guard match existence for /api/matches/:id/*
  app.use('/api/matches/:id', (req: Request, res: Response, next: NextFunction) => {
    if (req.params.id !== simulator.matchId) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    next();
  });

  app.get('/api/matches/:id', (_req: Request, res: Response) => {
    res.json({
      match: toMatchSummary(simulator, db),
      summaries: simulator.getSummaries(),
    });
  });

  app.get('/api/matches/:id/balls', (req: Request, res: Response) => {
    const rawSince = Number(req.query.since ?? 0);
    const since = Number.isFinite(rawSince) && rawSince >= 0 ? Math.floor(rawSince) : 0;
    const rawLimit = req.query.limit !== undefined ? Number(req.query.limit) : undefined;
    const limit = rawLimit && Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(500, Math.floor(rawLimit)) : undefined;
    const balls = db.getBallsSince(simulator.matchId, since, limit);
    res.json({ balls });
  });

  app.get('/api/matches/:id/summaries', (_req: Request, res: Response) => {
    res.json({ summaries: simulator.getSummaries() });
  });

  // ---- Predictions & Leaderboard ----
  app.post('/api/matches/:id/predictions', requireAuth, (req: Request, res: Response) => {
    const parsed = predictionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid prediction payload.' });
      return;
    }
    const { innings, over, bucket } = parsed.data;
    const snapshot = simulator.getSnapshot();

    if (snapshot.matchStatus === 'completed') {
      res.status(409).json({ error: 'Match is completed. Predictions are closed.' });
      return;
    }

    const openOver = snapshot.nextOver;
    if (innings !== openOver.innings || over !== openOver.over) {
      res.status(409).json({
        error: `Predictions are locked. Only innings ${openOver.innings}, over ${openOver.over} is currently open.`,
      });
      return;
    }

    try {
      const record = db.createPrediction(
        req.user!.id,
        simulator.matchId,
        simulator.getCurrentInningsId(),
        innings,
        over,
        bucket
      );
      res.status(201).json(record);
    } catch {
      res.status(409).json({ error: 'You have already submitted a prediction for this over.' });
    }
  });

  app.get('/api/matches/:id/predictions/me', requireAuth, (req: Request, res: Response) => {
    const predictions = db.getUserPredictions(req.user!.id, simulator.matchId);
    res.json({ predictions });
  });

  app.get('/api/matches/:id/leaderboard', (_req: Request, res: Response) => {
    res.json({ leaderboard: db.getLeaderboard(simulator.matchId) });
  });

  // ---- Fan Chat ----
  app.get('/api/matches/:id/chat', (_req: Request, res: Response) => {
    res.json({ messages: db.getRecentChat(simulator.matchId, 60) });
  });

  app.post('/api/matches/:id/chat', requireAuth, async (req: Request, res: Response) => {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat message.' });
      return;
    }

    const rl = await eventBus.checkRateLimit(`chat:${req.user!.id}`, 5, 10_000);
    if (!rl.allowed) {
      res.status(429).json({
        error: 'Rate limit exceeded: max 5 messages per 10 seconds.',
        retryAfterMs: rl.retryAfterMs,
      });
      return;
    }

    const moderation = await moderateChatMessage(parsed.data.text);
    if (moderation.blocked) {
      res.status(422).json({ error: moderation.reason || 'Message blocked by moderation.' });
      return;
    }

    const message = db.createChatMessage(
      req.user!.id,
      simulator.matchId,
      req.user!.name,
      parsed.data.text,
      'approved'
    );
    await eventBus.publish(simulator.matchId, {
      type: 'chat',
      matchId: simulator.matchId,
      message,
    });
    res.status(201).json(message);
  });

  // ---- Ask the Match (AI Grounded Q&A) ----
  app.post('/api/matches/:id/ask', async (req: Request, res: Response) => {
    const parsed = askSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid question.' });
      return;
    }
    const result = await answerMatchQuestion(
      parsed.data.question,
      simulator.getCurrentInnings(),
      simulator.getSummaries()
    );
    res.json(result);
  });

  // ---- Admin Simulation Endpoint ----
  app.post('/api/matches/:id/simulate', requireAuth, requireAdmin, (req: Request, res: Response) => {
    const parsed = simulateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid simulation command.' });
      return;
    }
    const action = parsed.data?.action ?? 'ball';
    if (action === 'start') {
      simulator.start(parsed.data?.intervalMs);
      res.json({ ok: true, match: toMatchSummary(simulator, db) });
      return;
    }
    if (action === 'stop') {
      simulator.stop();
      res.json({ ok: true, match: toMatchSummary(simulator, db) });
      return;
    }
    if (action === 'reset') {
      const score = simulator.resetMatch();
      res.json({ ok: true, score, match: toMatchSummary(simulator, db) });
      return;
    }
    const ball = simulator.bowlNext();
    res.json({ ball, match: toMatchSummary(simulator, db) });
  });

  // ---- Admin System Telemetry ----
  app.get('/api/admin/status', requireAuth, requireAdmin, (_req: Request, res: Response) => {
    const gateway = getGateway();
    res.json({
      match: toMatchSummary(simulator, db),
      connectedClients: gateway?.getClientCount(simulator.matchId) ?? 0,
      redisConnected: eventBus.isRedisConnected(),
      dbProvider: config.dbProvider,
      aiConfigured: activeAiProvider !== 'fallback',
      aiProvider: activeAiProvider,
      aiModel: activeAiModel,
      uptimeSeconds: Math.floor(process.uptime()),
      stats: db.getStatsOverview(simulator.matchId),
    });
  });

  // ---- 404 & Error Handlers ----
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API Error]', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
