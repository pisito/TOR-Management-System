import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { initDb } from './initDb';
import { authRouter } from './routes/auth';
import { appsRouter } from './routes/applications';
import { usersRouter } from './routes/users';
import { dashboardRouter } from './routes/dashboard';
import { errorReportsRouter } from './routes/errorReports';

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(',') || '*',
  })
);
app.use(express.json({ limit: '2mb' }));

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRouter);
app.use('/api', usersRouter);
app.use('/api', dashboardRouter);
app.use('/api', errorReportsRouter);
app.use('/api', appsRouter);

// Fallback error handler.
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

async function start() {
  // Retry DB init a few times so we survive Postgres still warming up.
  for (let attempt = 1; attempt <= 10; attempt++) {
    try {
      await initDb();
      break;
    } catch (e) {
      console.log(`[startup] DB not ready (attempt ${attempt}/10), retrying in 3s...`);
      if (attempt === 10) throw e;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  app.listen(PORT, () => console.log(`[startup] Backend listening on :${PORT}`));
}

start().catch((e) => {
  console.error('Fatal startup error', e);
  process.exit(1);
});
