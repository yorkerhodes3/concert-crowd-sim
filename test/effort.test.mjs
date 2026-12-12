import test from 'node:test';
import assert from 'node:assert/strict';
import { effortReport } from '../tools/effort.mjs';

const plan = '| M0: host | 1 | 1.5 |\n| M1: response | 1 | 1.5 |';
const header = 'milestone,start_utc,end_utc,work\n';
const first = 'M0,2026-12-12T10:00:00Z,2026-12-12T11:30:00Z,Host\n';

test('only time beyond the buffer is an overrun, independently for a milestone and the project', () => {
  assert.equal(effortReport(plan, header + first)[0].overrun, 0);
  const extra = first + 'M0,2026-12-12T11:30:00Z,2026-12-12T11:35:10Z,Verify\n';
  const [m0, , total] = effortReport(plan, header + extra);
  assert.equal(m0.overrun, 310);
  assert.equal(total.overrun, 0);
  const finished = effortReport(plan, header + extra + 'M1,2026-12-12T12:00:00Z,2026-12-12T13:31:00Z,Rehearse');
  assert.equal(finished.at(-1).overrun, 370);
});

test('overlapping work cannot count the same elapsed time twice', () => {
  assert.throws(() => effortReport(plan, header + first + 'M1,2026-12-12T11:29:00Z,2026-12-12T12:00:00Z,Overlap'), /Overlapping/);
});
