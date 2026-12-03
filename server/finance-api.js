import express from 'express';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { invalid, transaction, validAmount } from './validation.js';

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

financeApi.use(['/transactions', '/settings'], authenticate, express.json({ limit: '8kb' }));
financeApi.param('id', (_req, res, next, id) => {
  if (!/^[a-zA-Z0-9]{20}$/.test(id)) return res.status(400).json({ error: 'Invalid transaction ID.' });
  next();
});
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
  const now = FieldValue.serverTimestamp();
  const doc = await req.account.collection('transactions').add({ ...fields, createdAt: now, updatedAt: now });
  res.status(201).json({ id: doc.id });
});
financeApi.put('/transactions/:id', async (req, res) => {
  const fields = transaction(req.body);
  await req.account.collection('transactions').doc(req.params.id).update({ ...fields, updatedAt: FieldValue.serverTimestamp() });
  res.sendStatus(204);
});
financeApi.delete('/transactions/:id', async (req, res) => {
  await req.account.collection('transactions').doc(req.params.id).delete({ exists: true });
  res.sendStatus(204);
});
financeApi.get('/settings', async (req, res) => {
  const doc = await req.account.collection('settings').doc('budget').get();
  res.json({ weeklyBudget: doc.get('weeklyBudget') ?? 0 });
});
financeApi.put('/settings', async (req, res) => {
  const amount = req.body?.weeklyBudget;
  if (!validAmount(amount, 0)) throw invalid('Enter a weekly budget from ₱0 to ₱999,999,999.99 with up to two decimal places.');
  await req.account.collection('settings').doc('budget').set({ weeklyBudget: amount });
  res.json({ weeklyBudget: amount });
});
financeApi.use((err, _req, res, _next) => {
  if (err.code === 5 || err.code === 9) return res.status(404).json({ error: 'Record could not be found.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  if (err.status === 400) return res.status(400).json({ error: err.message });
  if (err.status === 413) return res.status(413).json({ error: 'Request is too large.' });
  console.error('Firebase operation failed', err.code || err.name);
  res.status(503).json({ error: 'The database is unavailable. Please try again.' });
});
