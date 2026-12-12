import { subscribe } from '../services/teamEvents.js';
import * as service from '../services/teamService.js';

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

export async function showInvite(req, res) {
  const { name } = await service.findInvite(req.valid.params.code);
  res.json({ team: name });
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
