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
  return {
    income: income / 100, spent: spent / 100, balance: (income - spent) / 100,
    daily: daily / 100, weekly: weekly / 100, weekStart,
    left: (Math.round(budget * 100) - weekly) / 100,
    percent: budget ? Math.round(weekly / budget) : 0,
    breakdown: [...breakdown].sort((a, b) => b[1] - a[1]).map(([name, cents]) =>
      ({ name, amount: cents / 100, percent: Math.round(100 * cents / spent) }))
  };
}
