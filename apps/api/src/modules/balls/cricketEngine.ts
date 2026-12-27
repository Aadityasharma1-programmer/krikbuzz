import type {
  BatterStats,
  BowlerStats,
  DismissalType,
  ExtraType,
  InningsSummaryHighlight,
  MatchStatus,
  OverSummary,
  PredictionBucket,
  ScoreSnapshot,
} from '@krikbuzz/shared';
import { PREDICTION_BUCKETS } from '@krikbuzz/shared';

export interface TeamDef {
  name: string;
  shortName: string;
  players: string[];
}

export const TEAMS: [TeamDef, TeamDef] = [
  {
    name: 'Mumbai Mavericks',
    shortName: 'MUM',
    players: [
      'A. Rao',
      'K. Shah',
      'V. Nair',
      'R. Iyer',
      'S. Khan',
      'D. Patil',
      'M. Joshi',
      'H. Gill',
      'J. Das',
      'P. Sen',
      'T. Roy',
    ],
  },
  {
    name: 'Chennai Comets',
    shortName: 'CHN',
    players: [
      'N. Kumar',
      'B. Reddy',
      'G. Menon',
      'L. Pillai',
      'C. Bose',
      'F. Ali',
      'U. Singh',
      'E. Thomas',
      'Y. Verma',
      'O. Dutta',
      'I. Mehta',
    ],
  },
];

export const MAX_OVERS = 20;
export const MAX_WICKETS = 10;

export interface RawDeliveryOutcome {
  batterRuns?: number;
  extras?: number;
  extraType?: ExtraType | null;
  wicket?: boolean;
  dismissal?: DismissalType | null;
}

interface InternalBatter {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  dismissal: string | null;
}

interface InternalBowler {
  name: string;
  runs: number;
  balls: number;
  wickets: number;
  maidens: number;
}

export interface InningsState {
  number: number;
  bat: TeamDef;
  bowl: TeamDef;
  runs: number;
  wickets: number;
  legal: number;
  startedOver: number;
  overRuns: number;
  overWickets: number;
  overBalls: string[];
  overHistory: OverSummary[];
  recentBalls: string[];
  striker: string;
  nonStriker: string;
  nextIn: number;
  batters: Record<string, InternalBatter>;
  bowlers: Record<string, InternalBowler>;
  partnershipRuns: number;
  partnershipBalls: number;
  bestPartnership: { runs: number; balls: number; batters: [string, string] };
  target: number | null;
}

export interface AppliedBallResult {
  innings: number;
  over: number;
  ball: number;
  batterRuns: number;
  extras: number;
  extraType: ExtraType | null;
  runs: number;
  isLegal: boolean;
  wicket: boolean;
  dismissal: DismissalType | null;
  batter: string;
  bowler: string;
  overRunsCompleted: number;
  overDone: boolean;
  inningsEnded: boolean;
}

export function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function bowlerFor(s: InningsState): string {
  const overIndex = Math.floor(s.legal / 6);
  // Rotate through 5 main bowlers (players 6..10)
  return s.bowl.players[10 - (overIndex % 5)];
}

export function newInnings(number: number, target: number | null = null): InningsState {
  const bat = TEAMS[(number - 1) % 2];
  const bowl = TEAMS[number % 2];
  return {
    number,
    bat,
    bowl,
    runs: 0,
    wickets: 0,
    legal: 0,
    startedOver: 0,
    overRuns: 0,
    overWickets: 0,
    overBalls: [],
    overHistory: [],
    recentBalls: [],
    striker: bat.players[0],
    nonStriker: bat.players[1],
    nextIn: 2,
    batters: {
      [bat.players[0]]: { name: bat.players[0], runs: 0, balls: 0, fours: 0, sixes: 0, out: false, dismissal: null },
      [bat.players[1]]: { name: bat.players[1], runs: 0, balls: 0, fours: 0, sixes: 0, out: false, dismissal: null },
    },
    bowlers: {},
    partnershipRuns: 0,
    partnershipBalls: 0,
    bestPartnership: { runs: 0, balls: 0, batters: [bat.players[0], bat.players[1]] },
    target,
  };
}

export function randomOutcome(rand: () => number = Math.random): RawDeliveryOutcome {
  const r = rand();
  if (r < 0.04) return { extraType: 'wide', extras: 1, batterRuns: 0 };
  if (r < 0.06) return { extraType: 'noball', extras: 1, batterRuns: rand() < 0.3 ? 4 : 0 };
  if (r < 0.075) return { extraType: 'legbye', extras: 1, batterRuns: 0 };
  if (r < 0.085) return { extraType: 'bye', extras: 1, batterRuns: 0 };
  if (r < 0.135) {
    const dismissals: DismissalType[] = ['bowled', 'caught', 'lbw', 'caught', 'bowled'];
    return { wicket: true, batterRuns: 0, extras: 0, dismissal: dismissals[Math.floor(rand() * dismissals.length)] };
  }
  const pool = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 4, 6];
  const batterRuns = pool[Math.floor(rand() * pool.length)];
  return { batterRuns, extras: 0 };
}

function ballBadge(b: {
  wicket: boolean;
  extraType: ExtraType | null;
  batterRuns: number;
  extras: number;
  runs: number;
}): string {
  if (b.wicket) return 'W';
  if (b.extraType === 'wide') return b.runs > 1 ? `${b.runs}wd` : 'wd';
  if (b.extraType === 'noball') return b.batterRuns > 0 ? `${b.runs}nb` : 'nb';
  if (b.extraType === 'legbye') return `${b.extras}lb`;
  if (b.extraType === 'bye') return `${b.extras}b`;
  return String(b.batterRuns);
}

export function applyDelivery(s: InningsState, outcome: RawDeliveryOutcome): AppliedBallResult {
  const extraType = outcome.extraType ?? null;
  const batterRuns = outcome.batterRuns ?? 0;
  const extras = outcome.extras ?? 0;
  const wicket = Boolean(outcome.wicket);
  const dismissal = wicket ? (outcome.dismissal ?? 'bowled') : null;

  const isLegal = extraType !== 'wide' && extraType !== 'noball';
  const total = batterRuns + extras;
  const batter = s.striker;
  const bowler = bowlerFor(s);
  const over = Math.floor(s.legal / 6) + 1;

  if (over !== s.startedOver) {
    s.startedOver = over;
    s.overRuns = 0;
    s.overWickets = 0;
    s.overBalls = [];
  }

  const bt = (s.batters[batter] ??= {
    name: batter,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    out: false,
    dismissal: null,
  });
  const bw = (s.bowlers[bowler] ??= {
    name: bowler,
    runs: 0,
    balls: 0,
    wickets: 0,
    maidens: 0,
  });

  s.runs += total;
  s.overRuns += total;
  s.partnershipRuns += total;
  bt.runs += batterRuns;
  if (batterRuns === 4) bt.fours += 1;
  if (batterRuns === 6) bt.sixes += 1;

  if (extraType !== 'wide') {
    bt.balls += 1;
    s.partnershipBalls += 1;
  }

  // Bowler is charged runs for everything except byes and leg-byes
  if (extraType !== 'bye' && extraType !== 'legbye') {
    bw.runs += total;
  }

  if (isLegal) {
    s.legal += 1;
    bw.balls += 1;
  }

  const badge = ballBadge({ wicket, extraType, batterRuns, extras, runs: total });
  s.overBalls.push(badge);
  s.recentBalls.push(badge);
  if (s.recentBalls.length > 18) s.recentBalls.shift();

  // Track best partnership before any wicket breaks it
  if (s.partnershipRuns > s.bestPartnership.runs) {
    s.bestPartnership = {
      runs: s.partnershipRuns,
      balls: s.partnershipBalls,
      batters: [s.striker, s.nonStriker],
    };
  }

  // Rotate strike for odd runs run between the wickets
  const runsRun = extraType === 'wide' || extraType === 'noball' ? Math.max(0, total - 1) : total;
  if (runsRun % 2 === 1) {
    [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
  }

  if (wicket) {
    bt.out = true;
    bt.dismissal = dismissal;
    bw.wickets += 1;
    s.wickets += 1;
    s.overWickets += 1;
    s.partnershipRuns = 0;
    s.partnershipBalls = 0;
    const nextBatter = s.bat.players[s.nextIn++];
    if (nextBatter) {
      s.striker = nextBatter;
      s.batters[nextBatter] ??= {
        name: nextBatter,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        out: false,
        dismissal: null,
      };
    }
  }

  const overCompleteByBalls = isLegal && s.legal % 6 === 0;
  const chasedTarget = s.target !== null && s.runs >= s.target;
  const inningsEnded = s.wickets >= MAX_WICKETS || s.legal >= MAX_OVERS * 6 || chasedTarget;
  const overDone = overCompleteByBalls || inningsEnded;

  const overRunsCompleted = s.overRuns;
  if (overCompleteByBalls && overRunsCompleted === 0) {
    bw.maidens += 1;
  }

  if (overDone) {
    s.overHistory.push({
      innings: s.number,
      over,
      runs: s.overRuns,
      wickets: s.overWickets,
      balls: [...s.overBalls],
    });
  }

  if (overCompleteByBalls) {
    [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
  }

  return {
    innings: s.number,
    over,
    ball: s.legal - (over - 1) * 6,
    batterRuns,
    extras,
    extraType,
    runs: total,
    isLegal,
    wicket,
    dismissal,
    batter,
    bowler,
    overRunsCompleted,
    overDone,
    inningsEnded,
  };
}

function toBatterStats(b: InternalBatter, onStrike = false): BatterStats {
  return {
    name: b.name,
    runs: b.runs,
    balls: b.balls,
    fours: b.fours,
    sixes: b.sixes,
    out: b.out,
    dismissal: b.dismissal,
    strikeRate: b.balls > 0 ? +((b.runs * 100) / b.balls).toFixed(1) : 0,
    onStrike,
  };
}

function toBowlerStats(b: InternalBowler): BowlerStats {
  return {
    name: b.name,
    runs: b.runs,
    balls: b.balls,
    overs: formatOvers(b.balls),
    wickets: b.wickets,
    maidens: b.maidens,
    economy: b.balls > 0 ? +((b.runs * 6) / b.balls).toFixed(2) : 0,
  };
}

export function buildSnapshot(
  s: InningsState,
  matchStatus: MatchStatus = 'live',
  resultText: string | null = null
): ScoreSnapshot {
  const strikerObj = s.batters[s.striker] ?? {
    name: s.striker,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    out: false,
    dismissal: null,
  };
  const nonStrikerObj = s.batters[s.nonStriker] ?? {
    name: s.nonStriker,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    out: false,
    dismissal: null,
  };

  const bowlerName = bowlerFor(s);
  const bowlerObj = s.bowlers[bowlerName] ?? {
    name: bowlerName,
    runs: 0,
    balls: 0,
    wickets: 0,
    maidens: 0,
  };

  const ballsLeft = Math.max(0, MAX_OVERS * 6 - s.legal);
  const runsNeeded = s.target !== null ? Math.max(0, s.target - s.runs) : null;
  const requiredRate =
    runsNeeded !== null && ballsLeft > 0 ? +((runsNeeded * 6) / ballsLeft).toFixed(2) : null;

  return {
    innings: s.number,
    team: s.bat.name,
    against: s.bowl.name,
    runs: s.runs,
    wickets: s.wickets,
    legalBalls: s.legal,
    overs: formatOvers(s.legal),
    runRate: s.legal > 0 ? +((s.runs * 6) / s.legal).toFixed(2) : 0,
    target: s.target,
    requiredRate,
    batters: [toBatterStats(strikerObj, true), toBatterStats(nonStrikerObj, false)],
    allBatters: s.bat.players
      .filter((p) => s.batters[p])
      .map((p) => toBatterStats(s.batters[p], p === s.striker)),
    bowler: toBowlerStats(bowlerObj),
    allBowlers: Object.values(s.bowlers).map(toBowlerStats),
    recentBalls: [...s.recentBalls],
    overHistory: [...s.overHistory],
    partnership: {
      runs: s.partnershipRuns,
      balls: s.partnershipBalls,
    },
    nextOver: {
      innings: s.number,
      over: s.startedOver + 1,
    },
    matchStatus,
    resultText,
  };
}

export function buildInningsHighlights(s: InningsState): InningsSummaryHighlight {
  const batters = Object.values(s.batters);
  const bowlers = Object.values(s.bowlers);

  const topBatter = batters.sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
  const topBowler = bowlers.sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];

  const highlights: string[] = [];
  if (topBatter) {
    highlights.push(
      `Highest individual score: ${topBatter.name} made ${topBatter.runs} off ${topBatter.balls} balls (${topBatter.fours}×4, ${topBatter.sixes}×6).`
    );
  }
  if (topBowler) {
    highlights.push(
      `Best bowling figures: ${topBowler.name} took ${topBowler.wickets}/${topBowler.runs} in ${formatOvers(topBowler.balls)} overs.`
    );
  }
  highlights.push(
    `Best partnership: ${s.bestPartnership.runs} runs off ${s.bestPartnership.balls} balls (${s.bestPartnership.batters.join(' & ')}).`
  );

  return {
    innings: s.number,
    battingTeam: s.bat.name,
    totalRuns: s.runs,
    wickets: s.wickets,
    overs: formatOvers(s.legal),
    highlights,
    generatedAt: new Date().toISOString(),
  };
}

export function bucketForRuns(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function scorePrediction(guess: PredictionBucket, actualRuns: number): number {
  const guessIdx = PREDICTION_BUCKETS.indexOf(guess);
  const actualIdx = PREDICTION_BUCKETS.indexOf(bucketForRuns(actualRuns));
  const diff = Math.abs(guessIdx - actualIdx);
  if (diff === 0) return 10;
  if (diff === 1) return 3;
  return 0;
}
