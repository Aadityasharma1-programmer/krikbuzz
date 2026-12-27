import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newInnings,
  applyDelivery,
  buildSnapshot,
  buildInningsHighlights,
  scorePrediction,
  bucketForRuns,
} from '../apps/api/src/modules/balls/cricketEngine.js';

test('10 legal balls equal 1.4 overs; wides and no-balls do not count as legal balls', () => {
  const s = newInnings(1);
  for (let i = 0; i < 10; i++) applyDelivery(s, { batterRuns: 1 });
  applyDelivery(s, { extraType: 'wide', extras: 1 });
  applyDelivery(s, { extraType: 'noball', extras: 1, batterRuns: 0 });
  const snap = buildSnapshot(s);
  assert.equal(snap.overs, '1.4');
  assert.equal(s.runs, 12);
  assert.equal(s.legal, 10);
});

test('12 legal balls equal 2.0 overs and trigger overDone on balls 6 and 12', () => {
  const s = newInnings(1);
  const doneFlags: boolean[] = [];
  for (let i = 0; i < 12; i++) {
    doneFlags.push(applyDelivery(s, { batterRuns: 0 }).overDone);
  }
  assert.equal(buildSnapshot(s).overs, '2.0');
  assert.equal(doneFlags[5], true);
  assert.equal(doneFlags[11], true);
  assert.equal(doneFlags.filter(Boolean).length, 2);
});

test('byes and leg-byes add team runs but not batter runs or bowler runs', () => {
  const s = newInnings(1);
  applyDelivery(s, { extraType: 'legbye', extras: 1 });
  applyDelivery(s, { extraType: 'bye', extras: 2 });
  assert.equal(s.runs, 3);
  const totalBatterRuns = Object.values(s.batters).reduce((sum, b) => sum + b.runs, 0);
  const totalBowlerRuns = Object.values(s.bowlers).reduce((sum, bw) => sum + bw.runs, 0);
  assert.equal(totalBatterRuns, 0);
  assert.equal(totalBowlerRuns, 0);
  assert.equal(s.legal, 2);
});

test('wickets update batter out status, bowler wickets, total wickets, and bring next batter in', () => {
  const s = newInnings(1);
  const initialStriker = s.striker;
  const res = applyDelivery(s, { wicket: true, dismissal: 'bowled' });
  assert.equal(res.wicket, true);
  assert.equal(res.dismissal, 'bowled');
  assert.equal(s.wickets, 1);
  assert.equal(s.batters[initialStriker].out, true);
  assert.notEqual(s.striker, initialStriker);
  assert.equal(s.bowlers[res.bowler].wickets, 1);
});

test('boundaries increment fours and sixes properly', () => {
  const s = newInnings(1);
  const striker = s.striker;
  applyDelivery(s, { batterRuns: 4 });
  applyDelivery(s, { batterRuns: 6 });
  assert.equal(s.batters[striker].runs, 10);
  assert.equal(s.batters[striker].fours, 1);
  assert.equal(s.batters[striker].sixes, 1);
});

test('innings ends at 10 wickets and produces 3 grounded highlights', () => {
  const s = newInnings(1);
  applyDelivery(s, { batterRuns: 6 });
  applyDelivery(s, { batterRuns: 4 });
  let ended = false;
  for (let i = 0; i < 10; i++) {
    ended = applyDelivery(s, { wicket: true, dismissal: 'caught' }).inningsEnded;
  }
  assert.equal(ended, true);
  assert.equal(s.wickets, 10);
  const summary = buildInningsHighlights(s);
  assert.equal(summary.highlights.length, 3);
  assert.equal(summary.totalRuns, 10);
});

test('prediction bucket classification and scoring rules (10 / 3 / 0)', () => {
  assert.equal(bucketForRuns(0), '0-5');
  assert.equal(bucketForRuns(5), '0-5');
  assert.equal(bucketForRuns(6), '6-10');
  assert.equal(bucketForRuns(10), '6-10');
  assert.equal(bucketForRuns(11), '11+');

  assert.equal(scorePrediction('0-5', 3), 10);
  assert.equal(scorePrediction('6-10', 8), 10);
  assert.equal(scorePrediction('11+', 14), 10);
  assert.equal(scorePrediction('0-5', 8), 3);
  assert.equal(scorePrediction('6-10', 12), 3);
  assert.equal(scorePrediction('0-5', 12), 0);
  assert.equal(scorePrediction('11+', 2), 0);
});
