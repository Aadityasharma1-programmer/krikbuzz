import test from 'node:test';
import assert from 'node:assert';
import { newInnings, apply, snapshot, points } from '../cricket.js';

test('10 legal balls is 1.4 overs; wides and no-balls do not count', () => {
  const s = newInnings(1);
  for (let i = 0; i < 10; i++) apply(s, { batterRuns: 1 });
  apply(s, { extraType: 'wide', extras: 1 });
  apply(s, { extraType: 'noball', extras: 1 });
  assert.equal(snapshot(s).overs, '1.4');
  assert.equal(s.runs, 12);
});
test('leg byes are not batter runs; wickets count', () => {
  const s = newInnings(1);
  apply(s, { extraType: 'legbye', extras: 1 });
  apply(s, { wicket: true });
  assert.equal(Object.values(s.batters).reduce((a, b) => a + b.runs, 0), 0);
  assert.equal(s.wickets, 1);
});
test('prediction points', () => {
  assert.deepEqual([points('6-10', 8), points('0-5', 8), points('0-5', 12)], [10, 3, 0]);
});
