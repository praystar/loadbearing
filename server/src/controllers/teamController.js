import * as invitations from '../services/invitationService.js';
import { subscribe } from '../services/teamEvents.js';
import * as service from '../services/teamService.js';
import { maskEmail } from '../utils/maskEmail.js';

export async function getOwn(req, res) {
  res.json(await service.getTeam(req.user));
}

export async function start(req, res) {
  res.status(201).json(await service.startTeam(req.user, req.valid.body.name));
}

export async function join(req, res) {
  res.json(await service.joinTeam(req.user, req.valid.body.code));
}

export async function replaceInvite(req, res) {
  res.json(await service.replaceInvite(req.user));
}

export async function removeMember(req, res) {
  await service.removeMember(req.user, req.valid.params.id);
  res.status(204).end();
}

export async function invite(req, res) {
  res.status(201).json(await invitations.inviteByEmail(req.user, req.valid.body.email));
}

export async function listInvitations(req, res) {
  res.json(await invitations.listInvitations(req.user));
}

export async function cancelInvitation(req, res) {
  await invitations.cancelInvitation(req.user, req.valid.params.id);
  res.status(204).end();
}

export async function showInvite(req, res) {
  const { team, invitation } = await service.findInvite(req.valid.params.code);
  res.json(invitation ? { team: team.name, email: maskEmail(invitation.email) } : { team: team.name });
}

/** A Server-Sent Events stream: the browser reconnects by itself if it drops. */
export function events(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.write('retry: 5000\n\n');
  const stop = subscribe(req.user.team, (event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    // Someone who has left or been removed hears nothing more from this team.
    if (event === 'member-left' && req.user._id.equals(data.userId)) res.end();
  });
  // A comment now and then stops proxies from closing a quiet connection.
  const ping = setInterval(() => res.write(': ping\n\n'), 25_000);
  req.on('close', () => {
    clearInterval(ping);
    stop();
  });
}
