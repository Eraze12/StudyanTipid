import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, weeklyInsights, safeToSpend } from '../shared/finance.js';
import { transaction } from '../server/validation.js';

test('weekly budget thresholds use centavos before rounding the displayed percentage', () => {
  const monday = '2026-11-30';
  const expense = { date: monday, type: 'expense', category: 'Transportation' };
  const excluded = [{ ...expense, date: '2026-11-29', amount: 700 },
    { ...expense, date: '2026-12-01', amount: 25 }, { ...expense, type: 'income', amount: 3000 }];
  for (const [amount, expected, left] of [[2399.99, 'within', 600.01], [2400, 'near', 600],
    [3000, 'near', 0], [3000.01, 'over', -.01], [3500, 'over', -500]]) {
    const summary = summarize([...excluded, { ...expense, amount }], 3000, monday);
    assert.equal(summary.weekly, amount);
    assert.equal(summary.budgetStatus, expected);
    assert.equal(summary.left, left);
    if (amount === 3500) assert.equal(summary.percent.toFixed(2), '116.67');
  }
  for (const budget of [undefined, null, 0]) {
    const summary = summarize([{ ...expense, amount: 100 }], budget, monday);
    assert.equal(summary.budgetStatus, 'unset');
    assert.equal(summary.percent, 0);
  }
});

test('weekly insights use elapsed Philippine calendar days and keep older expenses unclassified', () => {
  const date = '2026-12-02';
  const base = { date, type: 'expense', category: 'Food & Drinks', description: '' };
  const rows = [
    { ...base, amount: 50, spendingType: 'need' }, { ...base, amount: 30, spendingType: 'want' },
    { ...base, amount: 20, category: 'Transportation', date: '2026-11-30' },
    { ...base, amount: 800, date: '2026-11-29' }, { ...base, type: 'income', amount: 1000 }
  ];
  const summary = summarize(rows, 500, date);
  const report = weeklyInsights(rows, summary, date);
  assert.equal(summary.weekly, 100);
  assert.equal(report.average, 33.33);
  assert.deepEqual(report.shares.map(x => x.percent), [50, 30, 20]);
  assert.equal(report.breakdown[0].amount, 80);
  assert.deepEqual(weeklyInsights([], summarize([], 0, date), date).shares.map(s => s.percent), [0,0,0]);
  const past = { ...base, date: '2000-01-01', amount: 1 };
  assert.equal(transaction(past).spendingType, undefined);
  assert.throws(() => transaction({ ...past, spendingType: 'invalid' }));
  assert.equal(transaction({ ...past, type: 'income', spendingType: 'want' }).spendingType, undefined);
});

test('safe-to-spend reserves each eligible payment once, includes overdue bills and floors centavos', () => {
  const today = '2026-12-02', next = '2026-12-05';
  const goals = [{ status: 'active', savedAmount: 100 }, { status: 'released', savedAmount: 100 }];
  const bill = { status: 'unpaid', expectedAmount: 60, setAside: 20, dueDate: next };
  const bills = [bill, { ...bill, dueDate: '2026-11-30' }, { ...bill, status: 'paid' }, { ...bill, dueDate: '2026-12-06' }];
  const result = safeToSpend(500, goals, bills, next, today);
  assert.deepEqual(result, {days:3, goals:100, payments:120, available:280, daily:93.33});
  assert.equal(safeToSpend(100, goals, bills, next, today).daily, null);
  assert.equal(safeToSpend(220, goals, bills, next, today).daily, 0);
  for (const invalid of [null, today, '2026-12-01', '2027-02-30']) assert.equal(safeToSpend(500, goals, bills, invalid, today), null);
});
