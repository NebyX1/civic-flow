import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adjacentRange, formatPlanningDate, periodRange, todayInMontevideo, validPlanningRange,
} from '../src/components/planning/dates.ts';

test('the Montevideo day changes at local midnight', () => {
  assert.equal(todayInMontevideo(new Date('2027-01-01T02:59:59Z')), '2026-12-31');
  assert.equal(todayInMontevideo(new Date('2027-01-01T03:00:00Z')), '2027-01-01');
});

test('weeks begin on Monday and keep a year-crossing interval', () => {
  const week = periodRange('week', '2027-01-03');
  assert.deepEqual(week, { from: '2026-12-28', to: '2027-01-03' });
  assert.deepEqual(adjacentRange('week', week, 1), { from: '2027-01-04', to: '2027-01-10' });
});

test('month navigation and date validation account for leap years', () => {
  const february = adjacentRange('month', periodRange('month', '2028-01-31'), 1);
  assert.deepEqual(february, { from: '2028-02-01', to: '2028-02-29' });
  assert.equal(validPlanningRange({ from: '2028-02-29', to: '2028-02-29' }), true);
  assert.equal(validPlanningRange({ from: '2027-02-29', to: '2027-03-01' }), false);
  assert.equal(validPlanningRange({ from: '2028-01-01', to: '2029-01-01' }), false);
  assert.equal(formatPlanningDate('2028-02-29'), '29/02/2028');
});
