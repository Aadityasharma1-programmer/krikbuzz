export type UserRole = 'fan' | 'admin';

export type PredictionBucket = '0-5' | '6-10' | '11+';

export const PREDICTION_BUCKETS: readonly PredictionBucket[] = ['0-5', '6-10', '11+'] as const;

export type ExtraType = 'wide' | 'noball' | 'bye' | 'legbye';

export type DismissalType = 'bowled' | 'caught' | 'lbw' | 'runout' | 'stumped';

export type CommentaryStatus = 'pending' | 'ai' | 'fallback' | 'failed';

export type ModerationStatus = 'approved' | 'blocked';

export type MatchStatus = 'live' | 'paused' | 'completed';

export type InningsStatus = 'live' | 'completed';

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface AuthResponse {
  token: string;
  user: UserPublic;
}

export interface BatterStats {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  dismissal?: string | null;
  strikeRate: number;
  onStrike?: boolean;
}

export interface BowlerStats {
  name: string;
  runs: number;
  balls: number;
  overs: string;
  wickets: number;
  maidens: number;
  economy: number;
}

export interface OverSummary {
  innings: number;
  over: number;
  runs: number;
  wickets: number;
  balls: string[];
}

export interface ScoreSnapshot {
  innings: number;
  team: string;
  against: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  target: number | null;
  requiredRate: number | null;
  batters: BatterStats[];
  allBatters: BatterStats[];
  bowler: BowlerStats;
  allBowlers: BowlerStats[];
  recentBalls: string[];
  overHistory: OverSummary[];
  partnership: {
    runs: number;
    balls: number;
  };
  nextOver: {
    innings: number;
    over: number;
  };
  matchStatus: MatchStatus;
  resultText: string | null;
}

export interface BallEvent {
  type: 'ball';
  seq: number;
  matchId: string;
  innings: number;
  over: number;
  ball: number;
  runs: number;
  batterRuns: number;
  extras: number;
  extraType: ExtraType | null;
  isLegal: boolean;
  wicket: boolean;
  dismissal: DismissalType | null;
  batter: string;
  bowler: string;
  overDone: boolean;
  inningsEnded: boolean;
  matchEnded: boolean;
  timestamp: string;
  commentary?: string | null;
  commentaryStatus?: CommentaryStatus;
  score: ScoreSnapshot;
}

export interface MatchSummary {
  id: string;
  name: string;
  teamA: string;
  teamB: string;
  status: MatchStatus;
  currentInnings: number;
  lastSeq: number;
  score: ScoreSnapshot;
  simulatorRunning: boolean;
  intervalMs: number;
}

export interface PredictionRecord {
  id: string;
  userId: string;
  matchId: string;
  innings: number;
  over: number;
  bucket: PredictionBucket;
  points: number | null;
  actualRuns: number | null;
  status: 'pending' | 'scored';
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  correct: number;
  adjacent: number;
  total: number;
  accuracy: number;
}

export interface ChatMessageDTO {
  id: string;
  userId: string;
  matchId: string;
  name: string;
  text: string;
  moderationStatus: ModerationStatus;
  ts: string;
}

export interface InningsSummaryHighlight {
  innings: number;
  battingTeam: string;
  totalRuns: number;
  wickets: number;
  overs: string;
  highlights: string[];
  generatedAt: string;
}

export type WsServerMessage =
  | BallEvent
  | { type: 'commentary'; matchId: string; ballSeq: number; text: string; status: CommentaryStatus }
  | { type: 'chat'; matchId: string; message: ChatMessageDTO }
  | { type: 'leaderboard'; matchId: string; leaderboard: LeaderboardEntry[] }
  | { type: 'innings_summary'; matchId: string; summary: InningsSummaryHighlight }
  | { type: 'simulator_status'; matchId: string; running: boolean; intervalMs: number; status: MatchStatus }
  | { type: 'replay_complete'; matchId: string; replayedCount: number; lastSeq: number };
