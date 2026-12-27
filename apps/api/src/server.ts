import { createServer } from 'node:http';
import bcrypt from 'bcryptjs';
import { activeAiModel, activeAiProvider, config } from './config/env.js';
import { AppDatabase } from './services/db.js';
import { EventBus } from './services/eventBus.js';
import { MatchSimulator } from './modules/simulator/matchSimulator.js';
import { RealtimeGateway } from './websocket/wsServer.js';
import { createApp } from './app.js';

async function bootstrap() {
  const db = new AppDatabase(config.sqlitePath);
  const eventBus = new EventBus(config.redisUrl);
  await eventBus.connect();

  // Seed admin user so RBAC-protected simulator controls are ready out of the box
  const adminHash = await bcrypt.hash(config.adminPassword, 10);
  db.upsertAdmin(config.adminEmail, adminHash);

  const simulator = new MatchSimulator(db, eventBus, config.demoMatchId, config.ballIntervalMs);

  let gateway: RealtimeGateway | null = null;
  const app = createApp({
    db,
    eventBus,
    simulator,
    getGateway: () => gateway,
  });

  const server = createServer(app);
  gateway = new RealtimeGateway(server, db, eventBus, new Set([config.demoMatchId]));

  // Seed a few initial deliveries if starting from a brand-new database so the dashboard is immediately lively
  if (simulator.getLastSeq() === 0) {
    for (let i = 0; i < 6; i++) {
      simulator.bowlNext();
    }
  }

  if (config.autoStartSimulator) {
    simulator.start(config.ballIntervalMs);
  }

  server.listen(config.port, () => {
    console.log(
      `[Krikbuzz API] Listening on http://localhost:${config.port} | WS: ws://localhost:${config.port}/ws?matchId=${config.demoMatchId}`
    );
    console.log(
      `[Krikbuzz API] DB: ${config.dbProvider} (${config.sqlitePath}) | Redis: ${eventBus.isRedisConnected() ? 'connected' : 'in-process fallback'} | AI: ${activeAiProvider} (${activeAiModel})`
    );
    console.log(`[Krikbuzz API] Admin account ready: ${config.adminEmail}`);
  });

  const shutdown = async () => {
    console.log('\n[Krikbuzz API] Shutting down gracefully...');
    simulator.stop();
    gateway?.close();
    await eventBus.close();
    db.close();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

bootstrap().catch((err) => {
  console.error('[Krikbuzz API] Fatal startup error:', err);
  process.exit(1);
});
