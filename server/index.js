import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
app.disable('x-powered-by');
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));
app.use(express.static(dist));
app.get('/{*path}', (req, res) => {
  if (path.extname(req.path) || !req.accepts('html')) return res.sendStatus(404);
  res.sendFile(path.join(dist, 'index.html'));
});

const port = Number(process.env.PORT || 3000);
app.listen(port, '0.0.0.0', () => console.log(`StudyanTipid listening on port ${port}`));
