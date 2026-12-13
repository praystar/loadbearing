import { Router } from 'express';
import * as controller from '../controllers/teamController.js';
import { requireTeam, requireUser } from '../middleware/session.js';
import { validate } from '../middleware/validate.js';
import { idParams, invitationBody, inviteParams, joinBody, teamBody } from '../validation/schemas.js';

export const teamRoutes = Router();

teamRoutes.use(requireUser);
teamRoutes
  .route('/')
  .get(requireTeam, controller.getOwn)
  .post(validate({ body: teamBody }), controller.start);
teamRoutes.get('/events', requireTeam, controller.events);
teamRoutes.post('/join', validate({ body: joinBody }), controller.join);
teamRoutes.post('/invite', requireTeam, controller.replaceInvite);
teamRoutes
  .route('/invitations')
  .get(requireTeam, controller.listInvitations)
  .post(requireTeam, validate({ body: invitationBody }), controller.invite);
teamRoutes.delete(
  '/invitations/:id',
  requireTeam,
  validate({ params: idParams }),
  controller.cancelInvitation,
);
teamRoutes.delete(
  '/members/:id',
  requireTeam,
  validate({ params: idParams }),
  controller.removeMember,
);

// Open to everyone, so an invited person sees which team it is before signing up.
export const inviteRoutes = Router();

inviteRoutes.get('/:code', validate({ params: inviteParams }), controller.showInvite);
