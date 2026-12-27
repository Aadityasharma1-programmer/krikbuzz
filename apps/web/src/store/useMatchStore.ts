'use client';

import { create } from 'zustand';
import type {
  BallEvent,
  ChatMessageDTO,
  CommentaryStatus,
  InningsSummaryHighlight,
  LeaderboardEntry,
  MatchStatus,
  ScoreSnapshot,
} from '@krikbuzz/shared';

export type ConnectionState = 'connecting' | 'live' | 'reconnecting' | 'offline';

interface MatchStoreState {
  matchId: string;
  connection: ConnectionState;
  lastSeq: number;
  score: ScoreSnapshot | null;
  balls: BallEvent[];
  chat: ChatMessageDTO[];
  leaderboard: LeaderboardEntry[];
  summaries: InningsSummaryHighlight[];
  simulatorRunning: boolean;
  intervalMs: number;
  lastBallFlash: 'none' | 'four' | 'six' | 'wicket';
  replayedCount: number;

  setConnection: (c: ConnectionState) => void;
  hydrateMatch: (data: {
    matchId: string;
    lastSeq: number;
    score: ScoreSnapshot;
    balls: BallEvent[];
    chat: ChatMessageDTO[];
    leaderboard: LeaderboardEntry[];
    summaries: InningsSummaryHighlight[];
    simulatorRunning: boolean;
    intervalMs: number;
  }) => void;
  applyBall: (ball: BallEvent) => void;
  applyCommentary: (ballSeq: number, text: string, status: CommentaryStatus) => void;
  appendChat: (msg: ChatMessageDTO) => void;
  setLeaderboard: (entries: LeaderboardEntry[]) => void;
  addSummary: (summary: InningsSummaryHighlight) => void;
  setSimulatorStatus: (running: boolean, intervalMs: number, status: MatchStatus) => void;
  setReplayedCount: (n: number) => void;
}

export const useMatchStore = create<MatchStoreState>((set) => ({
  matchId: 'demo',
  connection: 'connecting',
  lastSeq: 0,
  score: null,
  balls: [],
  chat: [],
  leaderboard: [],
  summaries: [],
  simulatorRunning: true,
  intervalMs: 2500,
  lastBallFlash: 'none',
  replayedCount: 0,

  setConnection: (connection) => set({ connection }),

  hydrateMatch: (data) =>
    set({
      matchId: data.matchId,
      lastSeq: data.lastSeq,
      score: data.score,
      balls: [...data.balls].sort((a, b) => b.seq - a.seq).slice(0, 80),
      chat: data.chat,
      leaderboard: data.leaderboard,
      summaries: data.summaries,
      simulatorRunning: data.simulatorRunning,
      intervalMs: data.intervalMs,
    }),

  applyBall: (ball) =>
    set((state) => {
      // Idempotency guard: ignore duplicate or out-of-order already-processed deliveries
      if (ball.seq <= state.lastSeq) return state;
      const flash = ball.wicket
        ? 'wicket'
        : ball.batterRuns === 6
          ? 'six'
          : ball.batterRuns === 4
            ? 'four'
            : 'none';
      const nextBalls = [ball, ...state.balls.filter((b) => b.seq !== ball.seq)].slice(0, 80);
      return {
        lastSeq: ball.seq,
        score: ball.score,
        balls: nextBalls,
        lastBallFlash: flash,
      };
    }),

  applyCommentary: (ballSeq, text, status) =>
    set((state) => ({
      balls: state.balls.map((b) =>
        b.seq === ballSeq ? { ...b, commentary: text, commentaryStatus: status } : b
      ),
    })),

  appendChat: (msg) =>
    set((state) => {
      if (state.chat.some((c) => c.id === msg.id)) return state;
      return { chat: [...state.chat.slice(-99), msg] };
    }),

  setLeaderboard: (leaderboard) => set({ leaderboard }),

  addSummary: (summary) =>
    set((state) => ({
      summaries: [...state.summaries.filter((s) => s.innings !== summary.innings), summary].sort(
        (a, b) => a.innings - b.innings
      ),
    })),

  setSimulatorStatus: (simulatorRunning, intervalMs, status) =>
    set((state) => ({
      simulatorRunning,
      intervalMs,
      score: state.score ? { ...state.score, matchStatus: status } : null,
    })),

  setReplayedCount: (replayedCount) => set({ replayedCount }),
}));
