import express from 'express';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { invalid, transaction, validAmount } from './validation.js';
import { plans } from './plans.js';
import { today, validDate } from '../shared/finance.js';

export const financeApi = express.Router();
const projectId = process.env.FIREBASE_PROJECT_ID;
const apiKey = process.env.FIREBASE_WEB_API_KEY;
const unavailable = 'Firebase setup is pending. Check the service environment.';
financeApi.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
financeApi.get('/firebase-config', (_req, res) => {
  if (!projectId || !apiKey) return res.status(503).json({ error: unavailable });
  res.json({ projectId, apiKey, authDomain: projectId + '.firebaseapp.com' });
});

async function authenticate(req, res, next) {
  const token = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Please sign in.' });
  if (!projectId) return res.status(503).json({ error: unavailable });
  const app = getApps()[0] || initializeApp({ projectId, credential: applicationDefault() });
  try {
    const { uid } = await getAuth(app).verifyIdToken(token);
    req.account = getFirestore(app).collection('users').doc(uid);
  } catch (err) {
    if (['auth/argument-error', 'auth/id-token-expired', 'auth/invalid-id-token',
        'auth/id-token-revoked'].includes(err.code))
      return res.status(401).json({ error: 'Your session is invalid. Please sign in again.' });
    throw err;
  }
  next();
}

financeApi.use(['/transactions', '/settings', '/savingsGoals', '/upcomingExpenses'], authenticate, express.json({ limit: '8kb' }));
function validateId(_req, res, next, id) {
  if (!/^[a-zA-Z0-9]{20}$/.test(id)) return res.status(400).json({ error: 'Invalid record ID.' });
  next();
}
financeApi.param('id', validateId);
plans.param('id', validateId);
financeApi.use(plans);
financeApi.get('/transactions', async (req, res) => {
  const rows = await req.account.collection('transactions').get();
  const records = rows.docs.map(doc => {
    const { createdAt, updatedAt, ...fields } = doc.data();
    return { ...fields, id: doc.id, createdAt: createdAt.toDate().toISOString(), updatedAt: updatedAt.toDate().toISOString() };
  });
  records.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  res.json(records);
});
financeApi.post('/transactions', async (req, res) => {
  const fields = transaction(req.body);
  if (fields.type === 'expense' && !fields.spendingType) throw invalid('Choose Need or Want.');
  const now = FieldValue.serverTimestamp();
  const doc = await req.account.collection('transactions').add({ ...fields, createdAt: now, updatedAt: now });
  res.status(201).json({ id: doc.id });
});
financeApi.put('/transactions/:id', async (req, res) => {
  const fields = transaction(req.body);
  const ref = req.account.collection('transactions').doc(req.params.id);
  await ref.firestore.runTransaction(async tx => {
    const row = await tx.get(ref);
    if (!row.exists) throw Object.assign(new Error('Transaction not found.'), { status: 404 });
    if (row.get('upcomingExpenseId') && fields.type !== 'expense')
      throw invalid('A linked payment must remain an expense. Delete it to undo payment.');
    if (fields.type === 'expense' && row.get('type') === 'income' && !fields.spendingType)
      throw invalid('Choose Need or Want when changing income to an expense.');
    if (fields.type === 'income') fields.spendingType = FieldValue.delete();
    tx.update(ref, { ...fields, updatedAt: FieldValue.serverTimestamp() });
  });
  res.sendStatus(204);
});
financeApi.delete('/transactions/:id', async (req, res) => {
  const ref = req.account.collection('transactions').doc(req.params.id);
  await ref.firestore.runTransaction(async tx => {
    const row = await tx.get(ref);
    if (!row.exists) throw Object.assign(new Error('Transaction not found.'), { status: 404 });
    const paymentId = row.get('upcomingExpenseId');
    if (paymentId) {
      const bill = await tx.get(req.account.collection('upcomingExpenses').doc(paymentId));
      if (bill.exists && bill.get('transactionId') === ref.id)
        tx.update(bill.ref, { status: 'unpaid', transactionId: FieldValue.delete(), version: FieldValue.increment(1) });
    }
    tx.delete(ref);
  });
  res.sendStatus(204);
});
financeApi.get('/settings', async (req, res) => {
  const doc = await req.account.collection('settings').doc('budget').get();
  res.json({ weeklyBudget: doc.get('weeklyBudget') ?? 0, nextAllowanceDate: doc.get('nextAllowanceDate') ?? null });
});
financeApi.put('/settings', async (req, res) => {
  const patch = {};
  if (req.body?.weeklyBudget !== undefined) {
    if (!validAmount(req.body.weeklyBudget, 0)) throw invalid('Enter a valid weekly budget.');
    patch.weeklyBudget = req.body.weeklyBudget;
  }
  if (req.body?.nextAllowanceDate !== undefined) {
    if (!validDate(req.body.nextAllowanceDate) || req.body.nextAllowanceDate <= today()) throw invalid('Choose a future allowance date.');
    patch.nextAllowanceDate = req.body.nextAllowanceDate;
  }
  if (!Object.keys(patch).length) throw invalid('Choose a setting to save.');
  await req.account.collection('settings').doc('budget').set(patch, { merge: true });
  res.json(patch);
});
financeApi.use((err, _req, res, _next) => {
  if (err.code === 5 || err.code === 9) return res.status(404).json({ error: 'Record could not be found.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  if ([400, 404, 409].includes(err.status)) return res.status(err.status).json({ error: err.message });
  if (err.status === 413) return res.status(413).json({ error: 'Request is too large.' });
  console.error('Firebase operation failed', err.code || err.name);
  res.status(503).json({ error: 'The database is unavailable. Please try again.' });
});
