import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { financeApi } from './finance-api.js';

const app = express();
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
app.disable('x-powered-by');
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api', financeApi);
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));
app.use(express.static(dist));
app.get('/{*path}', (req, res) => {
  if (path.extname(req.path) || !req.accepts('html')) return res.sendStatus(404);
  res.sendFile(path.join(dist, 'index.html'));
});

const port = Number(process.env.PORT || 3000);
const host = process.env.FIREBASE_AUTH_EMULATOR_HOST ? '127.0.0.1' : '0.0.0.0';
app.listen(port, host, () => console.log(`StudyanTipid listening on port ${port}`));
