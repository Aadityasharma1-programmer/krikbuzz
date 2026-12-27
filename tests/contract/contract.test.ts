import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import bcrypt from 'bcryptjs';
import { AppDatabase } from '../../apps/api/src/services/db.js';
import { EventBus } from '../../apps/api/src/services/eventBus.js';
import { MatchSimulator } from '../../apps/api/src/modules/simulator/matchSimulator.js';
import { RealtimeGateway } from '../../apps/api/src/websocket/wsServer.js';
import { createApp } from '../../apps/api/src/app.js';

test('API contract shapes match PRD section 10', async () => {
  const db = new AppDatabase(':memory:');
  const eventBus = new EventBus();
  const simulator = new MatchSimulator(db, eventBus, 'demo', 2500);
  db.upsertAdmin('admin@contract.local', await bcrypt.hash('secret1234', 10));
  simulator.bowlNext({ batterRuns: 4 });

  let gw: RealtimeGateway | null = null;
  const server = createServer(createApp({ db, eventBus, simulator, getGateway: () => gw }));
  gw = new RealtimeGateway(server, db, eventBus, new Set(['demo']));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const { port } = server.address() as { port: number };
  const base = `http://127.0.0.1:${port}`;

  try {
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.deepEqual(health, { status: 'ok' });

    const matches = (await fetch(`${base}/api/matches`).then((r) => r.json())) as {
      matches: Array<{ id: string }>;
    };
    assert.ok(Array.isArray(matches.matches));
    assert.equal(matches.matches[0].id, 'demo');

    const ballsRes = (await fetch(`${base}/api/matches/demo/balls?since=0`).then((r) =>
      r.json()
    )) as { balls: Array<Record<string, unknown>> };
    assert.equal(ballsRes.balls.length, 1);
    const b = ballsRes.balls[0];
    for (const key of ['type', 'seq', 'matchId', 'innings', 'over', 'ball', 'runs', 'wicket', 'extras', 'timestamp']) {
      assert.ok(key in b, `Missing required ball field: ${key}`);
    }
    assert.equal(b.type, 'ball');

    const lb = (await fetch(`${base}/api/matches/demo/leaderboard`).then((r) => r.json())) as {
      leaderboard: unknown[];
    };
    assert.ok(Array.isArray(lb.leaderboard));

    const ask = (await fetch(`${base}/api/matches/demo/ask`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question: 'Who is the top scorer?' }),
    }).then((r) => r.json())) as { answer?: string };
    assert.equal(typeof ask.answer, 'string');
  } finally {
    gw.close();
    simulator.stop();
    await eventBus.close();
    db.close();
    await new Promise<void>((r) => server.close(() => r()));
  }
});
