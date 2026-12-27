import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import bcrypt from 'bcryptjs';
import WebSocket from 'ws';
import { AppDatabase } from '../../apps/api/src/services/db.js';
import { EventBus } from '../../apps/api/src/services/eventBus.js';
import { MatchSimulator } from '../../apps/api/src/modules/simulator/matchSimulator.js';
import { RealtimeGateway } from '../../apps/api/src/websocket/wsServer.js';
import { createApp } from '../../apps/api/src/app.js';

interface TestHarness {
  baseUrl: string;
  wsUrl: string;
  simulator: MatchSimulator;
  db: AppDatabase;
  close: () => Promise<void>;
}

async function startHarness(): Promise<TestHarness> {
  const db = new AppDatabase(':memory:');
  const eventBus = new EventBus();
  await eventBus.connect();
  db.upsertAdmin('admin@test.local', await bcrypt.hash('AdminPass123!', 10));

  const simulator = new MatchSimulator(db, eventBus, 'demo', 2500);
  let gateway: RealtimeGateway | null = null;
  const app = createApp({ db, eventBus, simulator, getGateway: () => gateway });
  const server: Server = createServer(app);
  gateway = new RealtimeGateway(server, db, eventBus, new Set(['demo']));

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

  return {
    baseUrl,
    wsUrl,
    simulator,
    db,
    close: async () => {
      simulator.stop();
      gateway?.close();
      await eventBus.close();
      db.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

async function postJson(url: string, body: unknown, token?: string) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data };
}

test('full end-to-end API, RBAC, prediction locking, chat moderation, rate limit, AI grounding, and WS replay', async () => {
  const h = await startHarness();
  try {
    // 1. Health check
    const health = await fetch(`${h.baseUrl}/api/health`).then((r) => r.json());
    assert.deepEqual(health, { status: 'ok' });

    // 2. Auth signup, duplicate rejection, login, invalid login
    const badPw = await postJson(`${h.baseUrl}/api/auth/signup`, {
      name: 'Short',
      email: 'short@test.local',
      password: '123',
    });
    assert.equal(badPw.status, 400);

    const signup = await postJson(`${h.baseUrl}/api/auth/signup`, {
      name: 'Aaditya',
      email: 'aaditya@test.local',
      password: 'password123',
    });
    assert.equal(signup.status, 201);
    const fanToken = String(signup.data.token);
    assert.ok(fanToken);
    assert.equal((signup.data.user as { role: string }).role, 'fan');

    const dup = await postJson(`${h.baseUrl}/api/auth/signup`, {
      name: 'Dup',
      email: 'aaditya@test.local',
      password: 'password123',
    });
    assert.equal(dup.status, 409);

    const badLogin = await postJson(`${h.baseUrl}/api/auth/login`, {
      email: 'aaditya@test.local',
      password: 'wrong-password',
    });
    assert.equal(badLogin.status, 401);

    const adminLogin = await postJson(`${h.baseUrl}/api/auth/login`, {
      email: 'admin@test.local',
      password: 'AdminPass123!',
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = String(adminLogin.data.token);
    assert.equal((adminLogin.data.user as { role: string }).role, 'admin');

    // 3. RBAC enforcement on backend
    const fanSim = await postJson(`${h.baseUrl}/api/matches/demo/simulate`, {}, fanToken);
    assert.equal(fanSim.status, 403);

    const fanAdminStatus = await fetch(`${h.baseUrl}/api/admin/status`, {
      headers: { authorization: `Bearer ${fanToken}` },
    });
    assert.equal(fanAdminStatus.status, 403);

    // 4. Prediction before over 1 starts -> allowed, duplicate rejected, invalid bucket rejected
    const invalidBucket = await postJson(
      `${h.baseUrl}/api/matches/demo/predictions`,
      { innings: 1, over: 1, bucket: '99+' },
      fanToken
    );
    assert.equal(invalidBucket.status, 400);

    const validPred = await postJson(
      `${h.baseUrl}/api/matches/demo/predictions`,
      { innings: 1, over: 1, bucket: '6-10' },
      fanToken
    );
    assert.equal(validPred.status, 201);

    const dupPred = await postJson(
      `${h.baseUrl}/api/matches/demo/predictions`,
      { innings: 1, over: 1, bucket: '0-5' },
      fanToken
    );
    assert.equal(dupPred.status, 409);

    // 5. Bowl ball 1 via admin simulate -> over 1 is now locked!
    const ball1 = await postJson(`${h.baseUrl}/api/matches/demo/simulate`, {}, adminToken);
    assert.equal(ball1.status, 200);

    // Another fan tries late prediction on over 1 -> rejected 409!
    const fan2 = await postJson(`${h.baseUrl}/api/auth/signup`, {
      name: 'Riya',
      email: 'riya@test.local',
      password: 'password123',
    });
    const fan2Token = String(fan2.data.token);
    const latePred = await postJson(
      `${h.baseUrl}/api/matches/demo/predictions`,
      { innings: 1, over: 1, bucket: '0-5' },
      fan2Token
    );
    assert.equal(latePred.status, 409);

    // Complete over 1 (bowl 5 more legal balls using simulator directly)
    for (let i = 0; i < 5; i++) {
      h.simulator.bowlNext({ batterRuns: 1, extras: 0 });
    }
    const lbRes = await fetch(`${h.baseUrl}/api/matches/demo/leaderboard`).then((r) => r.json()) as {
      leaderboard: Array<{ name: string; points: number; total: number }>;
    };
    assert.equal(lbRes.leaderboard.length, 1);
    assert.equal(lbRes.leaderboard[0].name, 'Aaditya');
    assert.ok(lbRes.leaderboard[0].points === 10 || lbRes.leaderboard[0].points === 3);

    // 6. WebSocket reconnect replay: connect with since=2 and verify we receive seq 3,4,5,6 in order
    const replayedSeqs: number[] = [];
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`${h.wsUrl}?matchId=demo&since=2`);
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString()) as { type: string; seq?: number };
        if (msg.type === 'ball' && msg.seq !== undefined) {
          replayedSeqs.push(msg.seq);
        }
        if (msg.type === 'replay_complete') {
          ws.close();
          resolve();
        }
      });
      ws.on('error', reject);
    });
    assert.deepEqual(replayedSeqs, [3, 4, 5, 6]);

    // 7. Chat moderation (422) & rate limit (429 after 5 messages in 10s)
    const emptyChat = await postJson(`${h.baseUrl}/api/matches/demo/chat`, { text: '   ' }, fanToken);
    assert.equal(emptyChat.status, 400);

    const abusiveChat = await postJson(
      `${h.baseUrl}/api/matches/demo/chat`,
      { text: 'You are an absolute idiot!' },
      fanToken
    );
    assert.equal(abusiveChat.status, 422);

    for (let i = 1; i <= 5; i++) {
      const ok = await postJson(
        `${h.baseUrl}/api/matches/demo/chat`,
        { text: `Great shot #${i}!` },
        fan2Token
      );
      assert.equal(ok.status, 201);
    }
    const rlBlocked = await postJson(
      `${h.baseUrl}/api/matches/demo/chat`,
      { text: 'Message 6 should be limited' },
      fan2Token
    );
    assert.equal(rlBlocked.status, 429);

    // 8. Ask the Match grounding + refusal
    const scoreAsk = await postJson(`${h.baseUrl}/api/matches/demo/ask`, {
      question: 'What is the current run rate?',
    });
    assert.equal(scoreAsk.status, 200);
    assert.match(String(scoreAsk.data.answer), /run rate/i);
    assert.equal(scoreAsk.data.grounded, true);

    const refuseAsk = await postJson(`${h.baseUrl}/api/matches/demo/ask`, {
      question: 'Who will win the World Cup next year?',
    });
    assert.equal(refuseAsk.status, 200);
    assert.equal(refuseAsk.data.grounded, false);
    assert.match(String(refuseAsk.data.answer), /can't answer/i);

    // 9. GET /api/matches/:id/balls?since=:seq
    const ballsSince = (await fetch(`${h.baseUrl}/api/matches/demo/balls?since=4`).then((r) =>
      r.json()
    )) as { balls: Array<{ seq: number }> };
    assert.deepEqual(
      ballsSince.balls.map((b) => b.seq),
      [5, 6]
    );
  } finally {
    await h.close();
  }
});
