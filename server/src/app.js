import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { bookingRoutes } from './routes/bookingRoutes.js';
import { equipmentRoutes } from './routes/equipmentRoutes.js';
import { getDashboard } from './services/dashboardService.js';

/** Builds the app without opening a port, so tests can use it directly. */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/dashboard', async (_req, res) => res.json(await getDashboard()));
  app.use('/api/equipment', equipmentRoutes);
  app.use('/api/bookings', bookingRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
