import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type {
  BallEvent,
  ChatMessageDTO,
  CommentaryStatus,
  InningsSummaryHighlight,
  LeaderboardEntry,
  MatchStatus,
  ModerationStatus,
  PredictionBucket,
  PredictionRecord,
  UserRole,
} from '@krikbuzz/shared';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface MatchRow {
  id: string;
  name: string;
  teamA: string;
  teamB: string;
  status: MatchStatus;
  currentInnings: number;
  createdAt: string;
}

export class AppDatabase {
  private db: DatabaseSync;

  constructor(filePath: string) {
    if (filePath !== ':memory:') {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
    }
    this.db = new DatabaseSync(filePath);
    this.init();
  }

  private init() {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'fan' CHECK(role IN ('fan', 'admin')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS matches (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        team_a TEXT NOT NULL,
        team_b TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'live' CHECK(status IN ('live', 'paused', 'completed')),
        current_innings INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS innings (
        id TEXT PRIMARY KEY,
        match_id TEXT NOT NULL,
        innings_number INTEGER NOT NULL,
        batting_team TEXT NOT NULL,
        bowling_team TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'live' CHECK(status IN ('live', 'completed')),
        total_runs INTEGER NOT NULL DEFAULT 0,
        wickets INTEGER NOT NULL DEFAULT 0,
        legal_balls INTEGER NOT NULL DEFAULT 0,
        UNIQUE(match_id, innings_number),
        FOREIGN KEY(match_id) REFERENCES matches(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS balls (
        id TEXT PRIMARY KEY,
        match_id TEXT NOT NULL,
        innings_id TEXT NOT NULL,
        seq INTEGER NOT NULL,
        over_number INTEGER NOT NULL,
        ball_number INTEGER NOT NULL,
        batter_name TEXT NOT NULL,
        bowler_name TEXT NOT NULL,
        batter_runs INTEGER NOT NULL DEFAULT 0,
        total_runs INTEGER NOT NULL DEFAULT 0,
        extras INTEGER NOT NULL DEFAULT 0,
        extra_type TEXT,
        is_legal INTEGER NOT NULL DEFAULT 1,
        is_wicket INTEGER NOT NULL DEFAULT 0,
        dismissal_type TEXT,
        payload_json TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        UNIQUE(match_id, seq),
        FOREIGN KEY(match_id) REFERENCES matches(id) ON DELETE CASCADE,
        FOREIGN KEY(innings_id) REFERENCES innings(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls(match_id, seq);
      CREATE INDEX IF NOT EXISTS idx_balls_innings_seq ON balls(innings_id, seq);

      CREATE TABLE IF NOT EXISTS commentaries (
        id TEXT PRIMARY KEY,
        ball_id TEXT NOT NULL UNIQUE,
        text TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'ai', 'fallback', 'failed')),
        created_at TEXT NOT NULL,
        FOREIGN KEY(ball_id) REFERENCES balls(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS predictions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        match_id TEXT NOT NULL,
        innings_id TEXT NOT NULL,
        innings_num INTEGER NOT NULL,
        over_number INTEGER NOT NULL,
        bucket TEXT NOT NULL CHECK(bucket IN ('0-5', '6-10', '11+')),
        points INTEGER,
        actual_runs INTEGER,
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'scored')),
        created_at TEXT NOT NULL,
        UNIQUE(user_id, innings_id, over_number),
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY(match_id) REFERENCES matches(id) ON DELETE CASCADE,
        FOREIGN KEY(innings_id) REFERENCES innings(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_predictions_lookup ON predictions(match_id, innings_id, over_number);
      CREATE INDEX IF NOT EXISTS idx_predictions_user ON predictions(user_id, match_id);

      CREATE TABLE IF NOT EXISTS chat_messages (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        match_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        text TEXT NOT NULL,
        moderation_status TEXT NOT NULL DEFAULT 'approved' CHECK(moderation_status IN ('approved', 'blocked')),
        created_at TEXT NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY(match_id) REFERENCES matches(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_chat_match_created ON chat_messages(match_id, created_at);

      CREATE TABLE IF NOT EXISTS innings_summaries (
        id TEXT PRIMARY KEY,
        match_id TEXT NOT NULL,
        innings_number INTEGER NOT NULL,
        summary_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(match_id, innings_number),
        FOREIGN KEY(match_id) REFERENCES matches(id) ON DELETE CASCADE
      );
    `);
  }

  close() {
    this.db.close();
  }

  // ---- Users ----
  createUser(name: string, email: string, passwordHash: string, role: UserRole = 'fan'): UserRow {
    const now = new Date().toISOString();
    const id = randomUUID();
    const normalizedEmail = email.trim().toLowerCase();
    this.db
      .prepare(
        `INSERT INTO users(id, name, email, password_hash, role, created_at, updated_at)
         VALUES(?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, name.trim(), normalizedEmail, passwordHash, role, now, now);
    return { id, name: name.trim(), email: normalizedEmail, passwordHash, role, createdAt: now, updatedAt: now };
  }

  upsertAdmin(email: string, passwordHash: string): UserRow {
    const normalized = email.trim().toLowerCase();
    const existing = this.findUserByEmail(normalized);
    const now = new Date().toISOString();
    if (existing) {
      this.db
        .prepare(`UPDATE users SET role='admin', password_hash=?, updated_at=? WHERE id=?`)
        .run(passwordHash, now, existing.id);
      return { ...existing, role: 'admin', passwordHash, updatedAt: now };
    }
    return this.createUser('Admin', normalized, passwordHash, 'admin');
  }

  findUserByEmail(email: string): UserRow | null {
    const row = this.db
      .prepare(
        `SELECT id, name, email, password_hash AS passwordHash, role, created_at AS createdAt, updated_at AS updatedAt
         FROM users WHERE email = ?`
      )
      .get(email.trim().toLowerCase()) as unknown as UserRow | undefined;
    return row ?? null;
  }

  findUserById(id: string): UserRow | null {
    const row = this.db
      .prepare(
        `SELECT id, name, email, password_hash AS passwordHash, role, created_at AS createdAt, updated_at AS updatedAt
         FROM users WHERE id = ?`
      )
      .get(id) as unknown as UserRow | undefined;
    return row ?? null;
  }

  // ---- Matches & Innings ----
  ensureMatch(id: string, name: string, teamA: string, teamB: string): MatchRow {
    const existing = this.getMatch(id);
    if (existing) return existing;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO matches(id, name, team_a, team_b, status, current_innings, created_at)
         VALUES(?, ?, ?, ?, 'live', 1, ?)`
      )
      .run(id, name, teamA, teamB, now);
    return { id, name, teamA, teamB, status: 'live', currentInnings: 1, createdAt: now };
  }

  getMatch(id: string): MatchRow | null {
    const row = this.db
      .prepare(
        `SELECT id, name, team_a AS teamA, team_b AS teamB, status, current_innings AS currentInnings, created_at AS createdAt
         FROM matches WHERE id = ?`
      )
      .get(id) as unknown as MatchRow | undefined;
    return row ?? null;
  }

  updateMatchState(id: string, status: MatchStatus, currentInnings: number) {
    this.db.prepare(`UPDATE matches SET status = ?, current_innings = ? WHERE id = ?`).run(status, currentInnings, id);
  }

  ensureInnings(matchId: string, inningsNumber: number, battingTeam: string, bowlingTeam: string): string {
    const existing = this.db
      .prepare(`SELECT id FROM innings WHERE match_id = ? AND innings_number = ?`)
      .get(matchId, inningsNumber) as { id: string } | undefined;
    if (existing) return existing.id;
    const id = randomUUID();
    this.db
      .prepare(
        `INSERT INTO innings(id, match_id, innings_number, batting_team, bowling_team, status, total_runs, wickets, legal_balls)
         VALUES(?, ?, ?, ?, ?, 'live', 0, 0, 0)`
      )
      .run(id, matchId, inningsNumber, battingTeam, bowlingTeam);
    return id;
  }

  updateInningsTotals(
    inningsId: string,
    totalRuns: number,
    wickets: number,
    legalBalls: number,
    status: 'live' | 'completed'
  ) {
    this.db
      .prepare(`UPDATE innings SET total_runs = ?, wickets = ?, legal_balls = ?, status = ? WHERE id = ?`)
      .run(totalRuns, wickets, legalBalls, status, inningsId);
  }

  // ---- Balls & Commentary ----
  insertBall(inningsId: string, event: BallEvent): string {
    const id = randomUUID();
    this.db
      .prepare(
        `INSERT INTO balls(
          id, match_id, innings_id, seq, over_number, ball_number,
          batter_name, bowler_name, batter_runs, total_runs, extras, extra_type,
          is_legal, is_wicket, dismissal_type, payload_json, timestamp
        ) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        event.matchId,
        inningsId,
        event.seq,
        event.over,
        event.ball,
        event.batter,
        event.bowler,
        event.batterRuns,
        event.runs,
        event.extras,
        event.extraType,
        event.isLegal ? 1 : 0,
        event.wicket ? 1 : 0,
        event.dismissal,
        JSON.stringify(event),
        event.timestamp
      );
    return id;
  }

  saveCommentary(matchId: string, seq: number, text: string, status: CommentaryStatus) {
    const row = this.db
      .prepare(`SELECT id, payload_json AS payloadJson FROM balls WHERE match_id = ? AND seq = ?`)
      .get(matchId, seq) as { id: string; payloadJson: string } | undefined;
    if (!row) return;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO commentaries(id, ball_id, text, status, created_at)
         VALUES(?, ?, ?, ?, ?)
         ON CONFLICT(ball_id) DO UPDATE SET text = excluded.text, status = excluded.status`
      )
      .run(randomUUID(), row.id, text, status, now);

    const parsed = JSON.parse(row.payloadJson) as BallEvent;
    parsed.commentary = text;
    parsed.commentaryStatus = status;
    this.db.prepare(`UPDATE balls SET payload_json = ? WHERE id = ?`).run(JSON.stringify(parsed), row.id);
  }

  getBallsSince(matchId: string, sinceSeq: number, limit?: number): BallEvent[] {
    const sql = limit
      ? `SELECT payload_json AS payloadJson FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC LIMIT ?`
      : `SELECT payload_json AS payloadJson FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC`;
    const rows = (limit
      ? this.db.prepare(sql).all(matchId, sinceSeq, limit)
      : this.db.prepare(sql).all(matchId, sinceSeq)) as Array<{ payloadJson: string }>;
    return rows.map((r) => JSON.parse(r.payloadJson) as BallEvent);
  }

  getAllBalls(matchId: string): BallEvent[] {
    return this.getBallsSince(matchId, 0);
  }

  getLastSeq(matchId: string): number {
    const row = this.db
      .prepare(`SELECT COALESCE(MAX(seq), 0) AS maxSeq FROM balls WHERE match_id = ?`)
      .get(matchId) as { maxSeq: number };
    return Number(row?.maxSeq ?? 0);
  }

  resetMatchData(matchId: string) {
    this.db.exec('BEGIN');
    try {
      this.db.prepare(`DELETE FROM predictions WHERE match_id = ?`).run(matchId);
      this.db.prepare(`DELETE FROM balls WHERE match_id = ?`).run(matchId);
      this.db.prepare(`DELETE FROM innings_summaries WHERE match_id = ?`).run(matchId);
      this.db.prepare(`DELETE FROM innings WHERE match_id = ?`).run(matchId);
      this.db.prepare(`UPDATE matches SET status = 'live', current_innings = 1 WHERE id = ?`).run(matchId);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  // ---- Predictions & Leaderboard ----
  createPrediction(
    userId: string,
    matchId: string,
    inningsId: string,
    inningsNum: number,
    overNumber: number,
    bucket: PredictionBucket
  ): PredictionRecord {
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO predictions(id, user_id, match_id, innings_id, innings_num, over_number, bucket, status, created_at)
         VALUES(?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
      )
      .run(id, userId, matchId, inningsId, inningsNum, overNumber, bucket, createdAt);
    return {
      id,
      userId,
      matchId,
      innings: inningsNum,
      over: overNumber,
      bucket,
      points: null,
      actualRuns: null,
      status: 'pending',
      createdAt,
    };
  }

  scorePredictionsForOver(
    matchId: string,
    inningsNum: number,
    overNumber: number,
    actualRuns: number,
    scoreFn: (bucket: PredictionBucket, runs: number) => number
  ): number {
    this.db.exec('BEGIN');
    try {
      const pending = this.db
        .prepare(
          `SELECT id, bucket FROM predictions
           WHERE match_id = ? AND innings_num = ? AND over_number = ? AND status = 'pending'`
        )
        .all(matchId, inningsNum, overNumber) as Array<{ id: string; bucket: PredictionBucket }>;

      const updateStmt = this.db.prepare(
        `UPDATE predictions SET points = ?, actual_runs = ?, status = 'scored' WHERE id = ? AND status = 'pending'`
      );
      for (const p of pending) {
        updateStmt.run(scoreFn(p.bucket, actualRuns), actualRuns, p.id);
      }
      this.db.exec('COMMIT');
      return pending.length;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  getLeaderboard(matchId: string): LeaderboardEntry[] {
    const rows = this.db
      .prepare(
        `SELECT
           u.id AS userId,
           u.name AS name,
           COALESCE(SUM(p.points), 0) AS points,
           COALESCE(SUM(CASE WHEN p.points = 10 THEN 1 ELSE 0 END), 0) AS correct,
           COALESCE(SUM(CASE WHEN p.points = 3 THEN 1 ELSE 0 END), 0) AS adjacent,
           COUNT(p.id) AS total
         FROM predictions p
         JOIN users u ON u.id = p.user_id
         WHERE p.match_id = ?
         GROUP BY u.id, u.name
         ORDER BY points DESC, correct DESC, adjacent DESC, u.name ASC
         LIMIT 50`
      )
      .all(matchId) as Array<{
      userId: string;
      name: string;
      points: number;
      correct: number;
      adjacent: number;
      total: number;
    }>;

    return rows.map((r, i) => ({
      rank: i + 1,
      userId: r.userId,
      name: r.name,
      points: Number(r.points),
      correct: Number(r.correct),
      adjacent: Number(r.adjacent),
      total: Number(r.total),
      accuracy: r.total > 0 ? Math.round((Number(r.correct) / Number(r.total)) * 100) : 0,
    }));
  }

  getUserPredictions(userId: string, matchId: string): PredictionRecord[] {
    const rows = this.db
      .prepare(
        `SELECT
           id, user_id AS userId, match_id AS matchId, innings_num AS innings,
           over_number AS over, bucket, points, actual_runs AS actualRuns,
           status, created_at AS createdAt
         FROM predictions
         WHERE user_id = ? AND match_id = ?
         ORDER BY created_at DESC
         LIMIT 100`
      )
      .all(userId, matchId) as unknown as PredictionRecord[];
    return rows;
  }

  // ---- Chat ----
  createChatMessage(
    userId: string,
    matchId: string,
    userName: string,
    text: string,
    moderationStatus: ModerationStatus = 'approved'
  ): ChatMessageDTO {
    const id = randomUUID();
    const ts = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO chat_messages(id, user_id, match_id, user_name, text, moderation_status, created_at)
         VALUES(?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, userId, matchId, userName, text, moderationStatus, ts);
    return { id, userId, matchId, name: userName, text, moderationStatus, ts };
  }

  getRecentChat(matchId: string, limit = 50): ChatMessageDTO[] {
    const rows = this.db
      .prepare(
        `SELECT
           id, user_id AS userId, match_id AS matchId, user_name AS name,
           text, moderation_status AS moderationStatus, created_at AS ts
         FROM chat_messages
         WHERE match_id = ? AND moderation_status = 'approved'
         ORDER BY created_at DESC
         LIMIT ?`
      )
      .all(matchId, limit) as unknown as ChatMessageDTO[];
    return rows.reverse();
  }

  // ---- Innings Summaries ----
  saveInningsSummary(matchId: string, summary: InningsSummaryHighlight) {
    this.db
      .prepare(
        `INSERT INTO innings_summaries(id, match_id, innings_number, summary_json, created_at)
         VALUES(?, ?, ?, ?, ?)
         ON CONFLICT(match_id, innings_number) DO UPDATE SET summary_json = excluded.summary_json`
      )
      .run(randomUUID(), matchId, summary.innings, JSON.stringify(summary), summary.generatedAt);
  }

  getInningsSummaries(matchId: string): InningsSummaryHighlight[] {
    const rows = this.db
      .prepare(
        `SELECT summary_json AS summaryJson FROM innings_summaries WHERE match_id = ? ORDER BY innings_number ASC`
      )
      .all(matchId) as Array<{ summaryJson: string }>;
    return rows.map((r) => JSON.parse(r.summaryJson) as InningsSummaryHighlight);
  }

  getStatsOverview(matchId: string) {
    const users = this.db.prepare(`SELECT COUNT(*) AS c FROM users`).get() as { c: number };
    const balls = this.db.prepare(`SELECT COUNT(*) AS c FROM balls WHERE match_id = ?`).get(matchId) as { c: number };
    const predictions = this.db
      .prepare(`SELECT COUNT(*) AS c FROM predictions WHERE match_id = ?`)
      .get(matchId) as { c: number };
    const chats = this.db
      .prepare(`SELECT COUNT(*) AS c FROM chat_messages WHERE match_id = ?`)
      .get(matchId) as { c: number };
    return {
      totalUsers: Number(users.c),
      totalBalls: Number(balls.c),
      totalPredictions: Number(predictions.c),
      totalChatMessages: Number(chats.c),
    };
  }
}
