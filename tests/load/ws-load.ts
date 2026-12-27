/**
 * 50-client concurrent WebSocket load test.
 * Verifies monotonic sequence ordering, zero gaps/duplicates, and sub-second latency.
 *
 * Run against a running API server:
 *   npm run test:load
 * Or specify a custom server:
 *   BASE=http://localhost:4000 npm run test:load
 */
import WebSocket from 'ws';

const CLIENT_COUNT = Number(process.env.CLIENTS || 50);
const DURATION_MS = Number(process.env.DURATION_MS || 12000);
const base = (process.env.BASE || 'http://localhost:4000').replace(/^http/, 'ws');

let receivedBalls = 0;
let gapsOrDuplicates = 0;
let worstLatencyMs = 0;
let connectedClients = 0;

const sockets = Array.from({ length: CLIENT_COUNT }, () => {
  const ws = new WebSocket(`${base}/ws?matchId=demo&since=1000000000`);
  let lastSeq = 0;
  ws.on('open', () => {
    connectedClients++;
  });
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString()) as { type: string; seq?: number; timestamp?: string };
    if (msg.type !== 'ball' || msg.seq === undefined) return;
    if (lastSeq > 0 && msg.seq !== lastSeq + 1) {
      gapsOrDuplicates++;
    }
    lastSeq = msg.seq;
    receivedBalls++;
    if (msg.timestamp) {
      worstLatencyMs = Math.max(worstLatencyMs, Date.now() - Date.parse(msg.timestamp));
    }
  });
  return ws;
});

setTimeout(() => {
  console.log({
    connectedClients,
    targetClients: CLIENT_COUNT,
    receivedBalls,
    gapsOrDuplicates,
    worstLatencyMs,
  });
  for (const s of sockets) s.close();
  if (
    receivedBalls === 0 ||
    gapsOrDuplicates > 0 ||
    connectedClients < CLIENT_COUNT ||
    worstLatencyMs > 1000
  ) {
    process.exitCode = 1;
  }
}, DURATION_MS);
