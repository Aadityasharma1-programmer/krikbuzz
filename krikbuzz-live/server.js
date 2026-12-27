import express from 'express';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { WebSocketServer } from 'ws';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { newInnings, apply, snapshot, randomOutcome, points, BUCKETS } from './cricket.js';
import { commentary, isAbusive, ask } from './ai.js';

const SECRET = process.env.JWT_SECRET || randomBytes(32).toString('hex');
const db = new DatabaseSync(process.env.DB_PATH || 'krikbuzz.db');
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, hash TEXT, role TEXT);
CREATE TABLE IF NOT EXISTS balls(seq INTEGER PRIMARY KEY, data TEXT);
CREATE TABLE IF NOT EXISTS predictions(user_id INTEGER, innings INTEGER, over INTEGER, bucket TEXT, points INTEGER, UNIQUE(user_id,innings,over));
CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, user_id INTEGER, name TEXT, text TEXT, ts TEXT);`);
const q = (sql, ...a) => db.prepare(sql).all(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);

if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD)
  run(`INSERT INTO users(name,email,hash,role) VALUES('Admin',?,?,'admin') ON CONFLICT(email) DO UPDATE SET role='admin', hash=excluded.hash`,
    process.env.ADMIN_EMAIL.toLowerCase(), bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10));

// Rebuild match state from stored balls after a restart.
let inn = newInnings(1), seq = 0;
for (const row of db.prepare('SELECT seq,data FROM balls ORDER BY seq').iterate()) {
  const b = JSON.parse(row.data);
  if (apply(inn, b).ended) inn = newInnings(inn.number + 1);
  seq = row.seq;
}

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const clients = new Set();
const broadcast = msg => { const s = JSON.stringify(msg); for (const c of clients) if (c.readyState === 1) c.send(s); };
const since = n => q('SELECT data FROM balls WHERE seq>? ORDER BY seq', n).map(r => JSON.parse(r.data));

// Replay and subscribe run synchronously, so no ball can slip in between them.
wss.on('connection', (ws, req) => {
  const p = new URL(req.url, 'http://x').searchParams;
  if (p.get('matchId') !== 'demo') return ws.close(1008, 'unknown match');
  ws.on('error', () => {});
  for (const b of since(Number(p.get('since')) || 0)) ws.send(JSON.stringify(b));
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));
});

function bowl() {
  const r = apply(inn, randomOutcome());
  const overRuns = inn.overRuns;
  if (r.ended) inn = newInnings(inn.number + 1);
  const ball = { type: 'ball', matchId: 'demo', seq: ++seq, timestamp: new Date().toISOString(), ...r, score: snapshot(inn) };
  run('INSERT INTO balls(seq,data) VALUES(?,?)', ball.seq, JSON.stringify(ball));
  broadcast(ball);
  if (r.overDone) {
    for (const p of q('SELECT rowid,bucket FROM predictions WHERE innings=? AND over=? AND points IS NULL', r.innings, r.over))
      run('UPDATE predictions SET points=? WHERE rowid=?', points(p.bucket, overRuns), p.rowid);
    broadcast({ type: 'leaderboard' });
  }
  commentary(ball).then(c => {
    run("UPDATE balls SET data=json_set(data,'$.commentary',?,'$.commentaryStatus',?) WHERE seq=?", c.text, c.status, ball.seq);
    broadcast({ type: 'commentary', ballSeq: ball.seq, text: c.text });
  }).catch(console.error);
  return ball;
}

app.use(express.json({ limit: '10kb' }));
app.use(express.static('public'));
const fail = (res, code, error) => res.status(code).json({ error });
const auth = (req, res, next) => {
  try { req.user = jwt.verify((req.headers.authorization || '').replace(/^Bearer /, ''), SECRET); next(); }
  catch { fail(res, 401, 'Log in first'); }
};
const session = u => ({ token: jwt.sign({ id: u.id, name: u.name, role: u.role }, SECRET, { expiresIn: '7d' }),
  user: { id: u.id, name: u.name, email: u.email, role: u.role } });

app.get('/api/health', (_, res) => res.json({ status: 'ok' }));
app.post('/api/auth/signup', async (req, res) => {
  const { email, password, name } = req.body ?? {};
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string' || password.length < 8 || typeof name !== 'string' || !name.trim())
    return fail(res, 400, 'Enter a name, a valid email and a password of 8+ characters');
  const hash = await bcrypt.hash(password, 10);
  try { run("INSERT INTO users(name,email,hash,role) VALUES(?,?,?,'fan')", name.trim().slice(0, 40), email.toLowerCase(), hash); }
  catch { return fail(res, 409, 'Email already registered'); }
  res.status(201).json(session(q('SELECT * FROM users WHERE email=?', email.toLowerCase())[0]));
});
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  const u = q('SELECT * FROM users WHERE email=?', String(email).toLowerCase())[0];
  if (!u || !(await bcrypt.compare(String(password), u.hash))) return fail(res, 401, 'Wrong email or password');
  res.json(session(u));
});

app.get('/api/matches', (_, res) => res.json({ matches: [{ id: 'demo', status: 'live', lastSeq: seq, score: snapshot(inn) }] }));
app.use('/api/matches/:id', (req, res, next) => req.params.id === 'demo' ? next() : fail(res, 404, 'Match not found'));
app.get('/api/matches/:id/balls', (req, res) => res.json({ balls: since(Number(req.query.since) || 0) }));

app.post('/api/matches/:id/predictions', auth, (req, res) => {
  const { innings, over, bucket } = req.body ?? {};
  if (!BUCKETS.includes(bucket)) return fail(res, 400, 'Bucket must be 0-5, 6-10 or 11+');
  const next = snapshot(inn).nextOver;
  if (innings !== next.innings || over !== next.over || over > 20)
    return fail(res, 409, `Only innings ${next.innings}, over ${next.over} is open`);
  try { run('INSERT INTO predictions(user_id,innings,over,bucket) VALUES(?,?,?,?)', req.user.id, innings, over, bucket); }
  catch { return fail(res, 409, 'You already predicted this over'); }
  res.status(201).json({ innings, over, bucket });
});
app.get('/api/matches/:id/leaderboard', (_, res) => res.json({ leaderboard: q(
  `SELECT u.name, COALESCE(SUM(p.points),0) AS points, SUM(p.points=10) AS correct, COUNT(*) AS total
   FROM predictions p JOIN users u ON u.id=p.user_id GROUP BY u.id ORDER BY points DESC, correct DESC LIMIT 50`)
  .map((r, i) => ({ rank: i + 1, ...r, correct: r.correct ?? 0 })) }));

const hits = new Map();
app.get('/api/matches/:id/chat', (_, res) => res.json({ messages: q('SELECT name,text,ts FROM chat ORDER BY id DESC LIMIT 50').reverse() }));
app.post('/api/matches/:id/chat', auth, async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 300) return fail(res, 400, 'Message must be 1 to 300 characters');
  const now = Date.now(), recent = (hits.get(req.user.id) ?? []).filter(t => now - t < 10000);
  if (recent.length >= 5) return fail(res, 429, 'Slow down: 5 messages per 10 seconds');
  hits.set(req.user.id, [...recent, now]);
  if (await isAbusive(text)) return fail(res, 422, 'Message blocked by moderation');
  const msg = { name: req.user.name, text, ts: new Date().toISOString() };
  run('INSERT INTO chat(user_id,name,text,ts) VALUES(?,?,?,?)', req.user.id, msg.name, msg.text, msg.ts);
  broadcast({ type: 'chat', ...msg });
  res.status(201).json(msg);
});
app.post('/api/matches/:id/ask', async (req, res) => {
  const question = req.body?.question;
  if (typeof question !== 'string' || !question.trim() || question.length > 300) return fail(res, 400, 'Ask a question up to 300 characters');
  res.json({ answer: await ask(question, inn) });
});
app.post('/api/matches/:id/simulate', auth, (req, res) =>
  req.user.role === 'admin' ? res.json({ ball: bowl() }) : fail(res, 403, 'Admins only'));

setInterval(bowl, 2500);
server.listen(process.env.PORT || 3000, () => console.log('Krikbuzz Live on', server.address().port));
