import express from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { categories, cents, today, validDate } from '../shared/finance.js';
import { invalid, validAmount } from './validation.js';

export const plans = express.Router();
const conflict = message => Object.assign(new Error(message), { status: 409 });
const missing = () => Object.assign(new Error('Record could not be found.'), { status: 404 });

function goalFields(body) {
  if (!validAmount(body.targetAmount) || !validAmount(body.savedAmount, 0) || body.savedAmount > body.targetAmount)
    throw invalid('Enter a positive target and a saved amount between zero and the target.');
  if (body.targetDate && !validDate(body.targetDate)) throw invalid('Choose a valid target date.');
  if (!['active', 'released'].includes(body.status)) throw invalid('Choose a goal status.');
  return { targetAmount: body.targetAmount, savedAmount: body.savedAmount, targetDate: body.targetDate || null, status: body.status };
}

function paymentFields(body) {
  if (!validAmount(body.expectedAmount) || !validAmount(body.setAside, 0) || body.setAside > body.expectedAmount)
    throw invalid('Enter a positive expected amount and a set-aside amount within that total.');
  if (!validDate(body.dueDate)) throw invalid('Choose a valid due date.');
  if (!categories.includes(body.category)) throw invalid('Choose an expense category.');
  return { expectedAmount: body.expectedAmount, setAside: body.setAside, dueDate: body.dueDate, category: body.category, status: 'unpaid' };
}

for (const [collection, validate] of [['savingsGoals', goalFields], ['upcomingExpenses', paymentFields]]) {
  const path = '/' + collection;
  function fields(body) {
    if (!body || typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 100)
      throw invalid('Enter a name of up to 100 characters.');
    return { name: body.name.trim(), ...validate(body) };
  }
  plans.get(path, async (req, res) => {
    const snap = await req.account.collection(collection).get();
    const rows = snap.docs.map(doc => ({ ...doc.data(), id: doc.id }));
    rows.sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || '') || a.name.localeCompare(b.name));
    res.json(rows);
  });
  plans.post(path, async (req, res) => {
    const doc = await req.account.collection(collection).add({ ...fields(req.body), version: 1 });
    res.status(201).json({ id: doc.id });
  });
  plans.put(path + '/:id', async (req, res) => {
    const patch = fields(req.body);
    const ref = req.account.collection(collection).doc(req.params.id);
    await ref.firestore.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw missing();
      if (snap.get('status') === 'paid') throw conflict('This payment is already recorded. Edit the transaction in history.');
      if (snap.get('version') !== req.body.version) throw conflict('This record changed. Reload it before saving.');
      tx.update(ref, { ...patch, version: FieldValue.increment(1) });
    });
    res.sendStatus(204);
  });
  plans.delete(path + '/:id', async (req, res) => {
    await req.account.collection(collection).doc(req.params.id).delete({ exists: true });
    res.sendStatus(204);
  });
}

plans.post('/savingsGoals/:id/contributions', async (req, res) => {
  const amount = req.body?.amount;
  if (!validAmount(amount)) throw invalid('Enter a positive contribution.');
  const ref = req.account.collection('savingsGoals').doc(req.params.id);
  await ref.firestore.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw missing();
    const goal = snap.data();
    if (goal.status !== 'active') throw conflict('Activate the goal before adding savings.');
    if (goal.version !== req.body.version) throw conflict('This goal changed. Reload it before contributing.');
    const saved = cents(goal.savedAmount) + cents(amount);
    if (saved > cents(goal.targetAmount)) throw invalid('The contribution exceeds the remaining amount.');
    tx.update(ref, { savedAmount: saved / 100, version: FieldValue.increment(1) });
  });
  res.sendStatus(204);
});

plans.post('/upcomingExpenses/:id/pay', async (req, res) => {
  const ref = req.account.collection('upcomingExpenses').doc(req.params.id);
  const entry = req.account.collection('transactions').doc();
  const id = await ref.firestore.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw missing();
    const bill = snap.data();
    if (bill.status === 'paid') return bill.transactionId;
    if (bill.version !== req.body?.version) throw conflict('This payment changed. Reload it before recording payment.');
    const purpose = req.body?.spendingType;
    if (!['need', 'want'].includes(purpose)) throw invalid('Choose Need or Want for the payment.');
    const now = FieldValue.serverTimestamp();
    tx.create(entry, { type: 'expense', amount: bill.expectedAmount, category: bill.category, description: bill.name,
      date: today(), spendingType: purpose, upcomingExpenseId: ref.id, createdAt: now, updatedAt: now });
    tx.update(ref, { status: 'paid', transactionId: entry.id, version: FieldValue.increment(1) });
    return entry.id;
  });
  res.json({ transactionId: id });
});
