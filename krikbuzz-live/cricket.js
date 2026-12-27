export const TEAMS = [
  { name: 'Mumbai Mavericks', players: ['A. Rao','K. Shah','V. Nair','R. Iyer','S. Khan','D. Patil','M. Joshi','H. Gill','J. Das','P. Sen','T. Roy'] },
  { name: 'Chennai Comets', players: ['N. Kumar','B. Reddy','G. Menon','L. Pillai','C. Bose','F. Ali','U. Singh','E. Thomas','Y. Verma','O. Dutta','I. Mehta'] },
];

export function newInnings(number) {
  const bat = TEAMS[(number - 1) % 2], bowl = TEAMS[number % 2];
  return { number, bat, bowl, runs: 0, wickets: 0, legal: 0, started: 0, overRuns: 0,
    striker: bat.players[0], nonStriker: bat.players[1], nextIn: 2, batters: {}, bowlers: {} };
}
export const bowlerFor = s => s.bowl.players[10 - (Math.floor(s.legal / 6) % 5)];
export const overs = n => `${Math.floor(n / 6)}.${n % 6}`;

// Outcome of one delivery; rand is injectable for tests.
export function randomOutcome(rand = Math.random) {
  const r = rand();
  if (r < 0.04) return { extraType: 'wide', extras: 1, batterRuns: 0 };
  if (r < 0.06) return { extraType: 'noball', extras: 1, batterRuns: rand() < 0.3 ? 4 : 0 };
  if (r < 0.08) return { extraType: 'legbye', extras: 1, batterRuns: 0 };
  if (r < 0.13) return { wicket: true, batterRuns: 0, extras: 0, dismissal: ['bowled','caught','lbw'][Math.floor(rand() * 3)] };
  const runs = [0,0,0,1,1,1,1,2,2,3,4,4,6][Math.floor(rand() * 13)];
  return { batterRuns: runs, extras: 0 };
}

// Mutates the innings and returns the ball record.
export function apply(s, o) {
  const b = { batterRuns: 0, extras: 0, extraType: null, wicket: false, dismissal: null, ...o };
  const legal = b.extraType !== 'wide' && b.extraType !== 'noball';
  const total = b.batterRuns + b.extras;
  const batter = s.striker, bowler = bowlerFor(s);
  const over = Math.floor(s.legal / 6) + 1;
  if (over !== s.started) { s.started = over; s.overRuns = 0; }
  const bt = s.batters[batter] ??= { runs: 0, balls: 0, out: false };
  const bw = s.bowlers[bowler] ??= { runs: 0, balls: 0, wickets: 0 };
  s.runs += total; s.overRuns += total;
  bt.runs += b.batterRuns;
  if (b.extraType !== 'wide') bt.balls++;
  if (!['bye','legbye'].includes(b.extraType)) bw.runs += total;
  if (legal) { s.legal++; bw.balls++; }
  const ran = ['wide','noball'].includes(b.extraType) ? b.batterRuns + b.extras - 1 : total;
  if (ran % 2) [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
  if (b.wicket) {
    bt.out = true; bw.wickets++; s.wickets++;
    s.striker = s.bat.players[s.nextIn++] ?? s.nonStriker;
  }
  const overDone = legal && s.legal % 6 === 0;
  if (overDone) [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
  const ended = s.wickets >= 10 || s.legal >= 120;
  return { ...b, innings: s.number, over, ball: s.legal - (over - 1) * 6, runs: total, isLegal: legal,
    batter, bowler, overDone: overDone || ended, ended };
}

export function snapshot(s) {
  const line = n => ({ name: n, ...(s.batters[n] ?? { runs: 0, balls: 0 }) });
  const bowler = bowlerFor(s);
  return { innings: s.number, team: s.bat.name, against: s.bowl.name, runs: s.runs, wickets: s.wickets,
    overs: overs(s.legal), runRate: s.legal ? +(s.runs * 6 / s.legal).toFixed(2) : 0,
    batters: [line(s.striker), line(s.nonStriker)],
    bowler: { name: bowler, ...(s.bowlers[bowler] ?? { runs: 0, balls: 0, wickets: 0 }) },
    nextOver: { innings: s.number, over: s.started + 1 } };
}

export const BUCKETS = ['0-5','6-10','11+'];
export const points = (guess, runs) => {
  const d = Math.abs(BUCKETS.indexOf(guess) - (runs <= 5 ? 0 : runs <= 10 ? 1 : 2));
  return d === 0 ? 10 : d === 1 ? 3 : 0;
};
