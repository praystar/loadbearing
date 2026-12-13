import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { rateLimit } from './middleware/rateLimit.js';
import { requireTeam, requireUser } from './middleware/session.js';
import { validate } from './middleware/validate.js';
import { accountRoutes, sessionRoutes } from './routes/accountRoutes.js';
import { assumptionRoutes } from './routes/assumptionRoutes.js';
import { decisionRoutes } from './routes/decisionRoutes.js';
import { repairRoutes } from './routes/repairRoutes.js';
import { inviteRoutes, teamRoutes } from './routes/teamRoutes.js';
import { workflowRoutes } from './routes/workflowRoutes.js';
import { createGeminiWriter } from './services/ai/gemini.js';
import { draftWorkflow } from './services/draftService.js';
import { getOverview } from './services/overviewService.js';
import { draftBody } from './validation/schemas.js';

/**
 * Builds the app without opening a port, so tests can use it directly.
 * `writeDraft` sends a prompt to the AI model; tests pass a stand-in, and null turns AI drafting off.
 * `draftTimeoutMs` is how long a draft may take before the app gives up.
 */
export function createApp({ writeDraft = createGeminiWriter(env.gemini), draftTimeoutMs = 20_000 } = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Behind a proxy such as Vercel's, the visitor's address is in X-Forwarded-For.
  app.set('trust proxy', env.trustProxy);
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/account', accountRoutes);
  // 10 wrong passwords for one email from one address, then a 15-minute wait.
  const logInLimit = rateLimit({
    limit: 10,
    windowMs: 15 * 60 * 1000,
    key: (req) => `${req.ip} ${String(req.body?.email ?? '').trim().toLowerCase()}`,
    failuresOnly: true,
  });
  app.post('/api/session', logInLimit);
  app.use('/api/session', sessionRoutes);
  app.use('/api/team', teamRoutes);
  app.use('/api/invites', inviteRoutes);

  // Everything below belongs to a team.
  const members = [requireUser, requireTeam];
  app.get('/api/overview', members, async (req, res) => res.json(await getOverview(req.user.team)));
  app.use('/api/assumptions', members, assumptionRoutes);
  app.use('/api/decisions', members, decisionRoutes);
  // 20 AI drafts per person per hour keeps the model bill small.
  const draftLimit = rateLimit({ limit: 20, windowMs: 60 * 60 * 1000, key: (req) => String(req.user._id) });
  app.post('/api/workflows/draft', members, draftLimit, validate({ body: draftBody }), async (req, res) =>
    res.json(await draftWorkflow(req.user, req.valid.body.request, writeDraft, { timeoutMs: draftTimeoutMs })),
  );
  app.use('/api/workflows', members, workflowRoutes);
  app.use('/api/repairs', members, repairRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
