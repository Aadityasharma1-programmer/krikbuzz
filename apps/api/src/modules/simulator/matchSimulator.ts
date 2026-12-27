import type { BallEvent, InningsSummaryHighlight, MatchStatus, ScoreSnapshot } from '@krikbuzz/shared';
import type { AppDatabase } from '../../services/db.js';
import type { EventBus } from '../../services/eventBus.js';
import {
  applyDelivery,
  buildInningsHighlights,
  buildSnapshot,
  newInnings,
  randomOutcome,
  scorePrediction,
  TEAMS,
  type InningsState,
  type RawDeliveryOutcome,
} from '../balls/cricketEngine.js';
import { generateBallCommentary } from '../ai/aiService.js';

export class MatchSimulator {
  readonly matchId: string;
  private innings: InningsState;
  private inningsId: string;
  private seq = 0;
  private timer: NodeJS.Timeout | null = null;
  private intervalMs: number;
  private status: MatchStatus = 'live';
  private resultText: string | null = null;
  private resetCooldownTicks = 0;

  constructor(
    private db: AppDatabase,
    private eventBus: EventBus,
    matchId: string,
    intervalMs: number
  ) {
    this.matchId = matchId;
    this.intervalMs = Math.max(500, intervalMs);
    this.db.ensureMatch(
      matchId,
      `${TEAMS[0].name} vs ${TEAMS[1].name}`,
      TEAMS[0].name,
      TEAMS[1].name
    );

    // Rebuild live match state synchronously from persisted balls so restarts never lose state or seq order
    this.innings = newInnings(1, null);
    this.inningsId = this.db.ensureInnings(matchId, 1, this.innings.bat.name, this.innings.bowl.name);

    const existingBalls = this.db.getAllBalls(matchId);
    for (const ball of existingBalls) {
      if (this.status === 'completed') {
        this.innings = newInnings(1, null);
        this.status = 'live';
        this.resultText = null;
      }
      const res = applyDelivery(this.innings, {
        batterRuns: ball.batterRuns,
        extras: ball.extras,
        extraType: ball.extraType,
        wicket: ball.wicket,
        dismissal: ball.dismissal,
      });
      this.seq = ball.seq;
      if (res.inningsEnded) {
        if (this.innings.number === 1) {
          const target = this.innings.runs + 1;
          this.innings = newInnings(2, target);
          this.inningsId = this.db.ensureInnings(matchId, 2, this.innings.bat.name, this.innings.bowl.name);
        } else {
          this.status = 'completed';
          this.resultText = this.computeResultText(this.innings);
        }
      }
    }
    this.inningsId = this.db.ensureInnings(
      matchId,
      this.innings.number,
      this.innings.bat.name,
      this.innings.bowl.name
    );
  }

  private computeResultText(secondInnings: InningsState): string {
    const target = secondInnings.target ?? 0;
    const firstRuns = target - 1;
    if (secondInnings.runs >= target) {
      const wicketsLeft = 10 - secondInnings.wickets;
      return `${secondInnings.bat.name} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`;
    }
    if (secondInnings.runs === firstRuns) {
      return 'Match tied!';
    }
    const margin = firstRuns - secondInnings.runs;
    return `${secondInnings.bowl.name} won by ${margin} run${margin === 1 ? '' : 's'}`;
  }

  getLastSeq(): number {
    return this.seq;
  }

  getCurrentInnings(): InningsState {
    return this.innings;
  }

  getCurrentInningsId(): string {
    return this.inningsId;
  }

  getSnapshot(): ScoreSnapshot {
    return buildSnapshot(this.innings, this.status, this.resultText);
  }

  isRunning(): boolean {
    return this.timer !== null;
  }

  getIntervalMs(): number {
    return this.intervalMs;
  }

  getStatus(): MatchStatus {
    return this.status;
  }

  getSummaries(): InningsSummaryHighlight[] {
    return this.db.getInningsSummaries(this.matchId);
  }

  start(intervalMs?: number): void {
    if (intervalMs) {
      this.intervalMs = Math.max(500, intervalMs);
    }
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.status = this.status === 'completed' ? 'completed' : 'live';
    this.db.updateMatchState(this.matchId, this.status, this.innings.number);
    this.timer = setInterval(() => {
      if (this.status === 'completed') {
        this.resetCooldownTicks++;
        if (this.resetCooldownTicks >= 4) {
          this.resetMatch();
        }
        return;
      }
      this.bowlNext();
    }, this.intervalMs);

    void this.eventBus.publish(this.matchId, {
      type: 'simulator_status',
      matchId: this.matchId,
      running: true,
      intervalMs: this.intervalMs,
      status: this.status,
    });
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.status === 'live') {
      this.status = 'paused';
      this.db.updateMatchState(this.matchId, 'paused', this.innings.number);
    }
    void this.eventBus.publish(this.matchId, {
      type: 'simulator_status',
      matchId: this.matchId,
      running: false,
      intervalMs: this.intervalMs,
      status: this.status,
    });
  }

  resetMatch(): ScoreSnapshot {
    this.resetCooldownTicks = 0;
    this.db.resetMatchData(this.matchId);
    this.seq = 0;
    this.status = 'live';
    this.resultText = null;
    this.innings = newInnings(1, null);
    this.inningsId = this.db.ensureInnings(this.matchId, 1, this.innings.bat.name, this.innings.bowl.name);
    this.db.updateMatchState(this.matchId, 'live', 1);
    const snap = this.getSnapshot();
    void this.eventBus.publish(this.matchId, {
      type: 'simulator_status',
      matchId: this.matchId,
      running: this.isRunning(),
      intervalMs: this.intervalMs,
      status: this.status,
    });
    return snap;
  }

  /**
   * Synchronously generates, validates, persists, and broadcasts a single delivery.
   * AI commentary is strictly fire-and-forget so it NEVER blocks live score updates.
   */
  bowlNext(customOutcome?: RawDeliveryOutcome): BallEvent {
    if (this.status === 'completed') {
      this.resetMatch();
    }

    const applied = applyDelivery(this.innings, customOutcome ?? randomOutcome());
    const ballInningsId = this.inningsId;
    const matchEnded = applied.inningsEnded && applied.innings === 2;

    if (applied.inningsEnded) {
      const summary = buildInningsHighlights(this.innings);
      this.db.saveInningsSummary(this.matchId, summary);
      this.db.updateInningsTotals(ballInningsId, this.innings.runs, this.innings.wickets, this.innings.legal, 'completed');

      void this.eventBus.publish(this.matchId, {
        type: 'innings_summary',
        matchId: this.matchId,
        summary,
      });

      if (applied.innings === 1) {
        const target = this.innings.runs + 1;
        this.innings = newInnings(2, target);
        this.inningsId = this.db.ensureInnings(this.matchId, 2, this.innings.bat.name, this.innings.bowl.name);
        this.db.updateMatchState(this.matchId, 'live', 2);
      } else {
        this.status = 'completed';
        this.resultText = this.computeResultText(this.innings);
        this.db.updateMatchState(this.matchId, 'completed', 2);
      }
    } else {
      this.db.updateInningsTotals(ballInningsId, this.innings.runs, this.innings.wickets, this.innings.legal, 'live');
    }

    const nextSeq = ++this.seq;
    const ballEvent: BallEvent = {
      type: 'ball',
      seq: nextSeq,
      matchId: this.matchId,
      innings: applied.innings,
      over: applied.over,
      ball: applied.ball,
      runs: applied.runs,
      batterRuns: applied.batterRuns,
      extras: applied.extras,
      extraType: applied.extraType,
      isLegal: applied.isLegal,
      wicket: applied.wicket,
      dismissal: applied.dismissal,
      batter: applied.batter,
      bowler: applied.bowler,
      overDone: applied.overDone,
      inningsEnded: applied.inningsEnded,
      matchEnded,
      timestamp: new Date().toISOString(),
      commentaryStatus: 'pending',
      score: buildSnapshot(this.innings, this.status, this.resultText),
    };

    // Persist delivery synchronously BEFORE broadcasting so reconnecting clients can always replay it
    this.db.insertBall(ballInningsId, ballEvent);
    void this.eventBus.publish(this.matchId, ballEvent);

    // Score over predictions once per completed over
    if (applied.overDone) {
      const scoredCount = this.db.scorePredictionsForOver(
        this.matchId,
        applied.innings,
        applied.over,
        applied.overRunsCompleted,
        scorePrediction
      );
      if (scoredCount > 0) {
        void this.eventBus.publish(this.matchId, {
          type: 'leaderboard',
          matchId: this.matchId,
          leaderboard: this.db.getLeaderboard(this.matchId),
        });
      }
    }

    // Asynchronous AI commentary generation (never blocks delivery broadcast)
    void generateBallCommentary(ballEvent)
      .then((c) => {
        try {
          this.db.saveCommentary(this.matchId, ballEvent.seq, c.text, c.status);
          void this.eventBus.publish(this.matchId, {
            type: 'commentary',
            matchId: this.matchId,
            ballSeq: ballEvent.seq,
            text: c.text,
            status: c.status,
          });
        } catch {
          // Database closed during graceful shutdown
        }
      })
      .catch(() => {
        try {
          this.db.saveCommentary(this.matchId, ballEvent.seq, `${ballEvent.bowler} to ${ballEvent.batter}.`, 'failed');
        } catch {
          // Database closed during graceful shutdown
        }
      });

    return ballEvent;
  }
}
