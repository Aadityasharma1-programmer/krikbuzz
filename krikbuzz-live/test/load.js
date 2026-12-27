// 50 clients against BASE (default local). Checks order, gaps and latency.
import WebSocket from 'ws';
const base = (process.env.BASE || 'http://localhost:3000').replace(/^http/, 'ws');
let bad = 0, worst = 0, got = 0;
const clients = Array.from({ length: 50 }, () => {
  const ws = new WebSocket(`${base}/ws?matchId=demo&since=1000000000`);
  let last = 0;
  ws.on('message', d => {
    const m = JSON.parse(d);
    if (m.type !== 'ball') return;
    if (last && m.seq !== last + 1) bad++;
    last = m.seq; got++; worst = Math.max(worst, Date.now() - Date.parse(m.timestamp));
  });
  return ws;
});
setTimeout(() => { console.log({ got, gapsOrDuplicates: bad, worstMs: worst }); clients.forEach(c => c.close()); }, 15000);
