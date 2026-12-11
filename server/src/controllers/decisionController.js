import * as service from '../services/decisionService.js';

// Express 5 forwards rejected promises to the error handler, so no try/catch here.

export async function list(req, res) {
  res.json(await service.listDecisions(req.user.team, req.valid.query));
}

export async function getOne(req, res) {
  res.json(await service.getDecision(req.user.team, req.valid.params.id));
}

export async function create(req, res) {
  res.status(201).json(await service.createDecision(req.user.team, req.valid.body));
}

export async function update(req, res) {
  res.json(await service.updateDecision(req.user.team, req.valid.params.id, req.valid.body));
}

export async function remove(req, res) {
  await service.deleteDecision(req.user.team, req.valid.params.id);
  res.status(204).end();
}
