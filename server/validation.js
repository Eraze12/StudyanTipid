import { categories, incomeCategory, today } from '../shared/finance.js';

export function validAmount(value, minimum = 0.01) {
  return typeof value === 'number' && Number.isFinite(value) && value >= minimum &&
    value <= 999999999.99 && value === Number(value.toFixed(2));
}

export function transaction(body) {
  const { amount, type, category, date, description } = body || {};
  if (!validAmount(amount)) throw invalid('Enter a positive peso amount with up to two decimal places.');
  if (!['income', 'expense'].includes(type)) throw invalid('Choose a transaction type.');
  if (type === 'expense' && !categories.includes(category)) throw invalid('Choose an expense category.');
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today())
    throw invalid('Choose today or an earlier date.');
  const parsed = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date)
    throw invalid('Choose a valid date.');
  if (typeof description !== 'string' || description.trim().length > 200)
    throw invalid('Keep the description within 200 characters.');
  return { amount, type, category: type === 'income' ? incomeCategory : category, description: description.trim(), date };
}

export function invalid(message) {
  return Object.assign(new Error(message), { status: 400 });
}
