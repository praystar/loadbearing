import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { requireTeam, requireUser } from './middleware/session.js';
import { accountRoutes, sessionRoutes } from './routes/accountRoutes.js';
import { assumptionRoutes } from './routes/assumptionRoutes.js';
import { decisionRoutes } from './routes/decisionRoutes.js';
import { repairRoutes } from './routes/repairRoutes.js';
import { inviteRoutes, teamRoutes } from './routes/teamRoutes.js';
import { workflowRoutes } from './routes/workflowRoutes.js';
import { getOverview } from './services/overviewService.js';

/** Builds the app without opening a port, so tests can use it directly. */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/account', accountRoutes);
  app.use('/api/session', sessionRoutes);
  app.use('/api/team', teamRoutes);
  app.use('/api/invites', inviteRoutes);

  // Everything below belongs to a team.
  const members = [requireUser, requireTeam];
  app.get('/api/overview', members, async (req, res) => res.json(await getOverview(req.user.team)));
  app.use('/api/assumptions', members, assumptionRoutes);
  app.use('/api/decisions', members, decisionRoutes);
  app.use('/api/workflows', members, workflowRoutes);
  app.use('/api/repairs', members, repairRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
