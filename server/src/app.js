import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { assumptionRoutes } from './routes/assumptionRoutes.js';
import { decisionRoutes } from './routes/decisionRoutes.js';

/** Builds the app without opening a port, so tests can use it directly. */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/assumptions', assumptionRoutes);
  app.use('/api/decisions', decisionRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
