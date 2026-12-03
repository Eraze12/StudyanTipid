export const categories = [
  'Food & Drinks', 'Transportation', 'School Supplies', 'Printing & Photocopying',
  'Mobile Load & Internet', 'Personal Expenses', 'Entertainment & Leisure', 'Others'
];
export const incomeCategory = 'Allowance / Income';
const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const manilaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit'
});
export const money = value => peso.format(value);
export const today = () => manilaDate.format(new Date());
export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
export const daysBetween = (start, end) => (Date.parse(end) - Date.parse(start)) / 86400000;
export const cents = value => Math.round(value * 100);
export const dateLabel = date => new Date(date + 'T00:00:00Z').toLocaleDateString(
  'en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }
);

export function summarize(records, budget, currentDate = today()) {
  const monday = new Date(currentDate + 'T00:00:00Z');
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  const weekStart = monday.toISOString().slice(0, 10);
  const breakdown = new Map();
  let income = 0, spent = 0, daily = 0, weekly = 0;
  for (const row of records) {
    const cents = Math.round(row.amount * 100);
    if (row.type === 'income') {
      income += cents;
      continue;
    }
    spent += cents;
    if (row.date === currentDate) daily += cents;
    if (row.date >= weekStart && row.date <= currentDate) weekly += cents;
    breakdown.set(row.category, (breakdown.get(row.category) || 0) + cents);
  }
  const limit = cents(budget || 0);
  let budgetStatus = 'unset';
  if (limit > 0) {
    if (weekly > limit) budgetStatus = 'over';
    else if (weekly * 5 >= limit * 4) budgetStatus = 'near';
    else budgetStatus = 'within';
  }
  return {
    income: income / 100, spent: spent / 100, balance: (income - spent) / 100,
    daily: daily / 100, weekly: weekly / 100, weekStart,
    left: (limit - weekly) / 100, budgetStatus,
    percent: limit > 0 ? weekly / limit * 100 : 0,
    breakdown: [...breakdown].sort((a, b) => b[1] - a[1]).map(([name, cents]) =>
      ({ name, amount: cents / 100, percent: Math.round(100 * cents / spent) }))
  };
}

export function weeklyInsights(records, summary, currentDate = today()) {
  const expenses = records.filter(row => row.type === 'expense' && row.date >= summary.weekStart && row.date <= currentDate);
  const groups = { need: 0, want: 0, unclassified: 0 };
  for (const row of expenses) {
    const group = ['need', 'want'].includes(row.spendingType) ? row.spendingType : 'unclassified';
    groups[group] += cents(row.amount);
  }
  const total = cents(summary.weekly);
  const shares = Object.entries(groups).map(([type, value]) => ({
    type, amount: value / 100, percent: total ? Math.round(value * 100 / total) : 0
  }));
  const breakdown = summarize(expenses, 0, currentDate).breakdown;
  let tip = 'Record an expense to start comparing your spending this week.';
  if (total && groups.unclassified === total) tip = 'Edit an expense and choose Need or Want to see what you can adjust.';
  else if (total && groups.want > groups.need) tip = 'Wants exceed needs this week. Set a limit for optional purchases before your next allowance.';
  else if (total) tip = 'Review your ' + breakdown[0].name.toLowerCase() + ' expenses first. This is your largest spending category this week.';
  return { shares, breakdown, tip, average: Math.round(total / (daysBetween(summary.weekStart, currentDate) + 1)) / 100 };
}

export function safeToSpend(balance, goals, payments, nextDate, currentDate = today()) {
  if (!validDate(nextDate) || nextDate <= currentDate) return null;
  const days = daysBetween(currentDate, nextDate);
  const reservedGoals = goals.reduce((sum, goal) => sum + (goal.status === 'active' ? cents(goal.savedAmount) : 0), 0);
  const reservedPayments = payments.reduce((sum, bill) => sum + (bill.status === 'unpaid' && bill.dueDate <= nextDate ? cents(bill.expectedAmount) : 0), 0);
  const available = cents(balance) - reservedGoals - reservedPayments;
  return { days, goals: reservedGoals / 100, payments: reservedPayments / 100, available: available / 100,
    daily: available < 0 ? null : Math.floor(available / days) / 100 };
}
