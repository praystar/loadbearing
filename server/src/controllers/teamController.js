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
