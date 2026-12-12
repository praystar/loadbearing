import * as service from '../services/assumptionService.js';

// Express 5 forwards rejected promises to the error handler, so no try/catch here.

export async function list(req, res) {
  res.json(await service.listAssumptions(req.user.team, req.valid.query));
}

export async function getOne(req, res) {
  res.json(await service.getAssumption(req.user.team, req.valid.params.id));
}

export async function create(req, res) {
  res.status(201).json(await service.createAssumption(req.user.team, req.valid.body));
}

export async function update(req, res) {
  res.json(await service.updateAssumption(req.user.team, req.valid.params.id, req.valid.body));
}

export async function remove(req, res) {
  await service.deleteAssumption(req.user.team, req.valid.params.id);
  res.status(204).end();
}

export async function addCheck(req, res) {
  res.status(201).json(await service.addCheck(req.user, req.valid.params.id, req.valid.body));
}

export async function linkWorkflow(req, res) {
  res.json(await service.linkWorkflow(req.user, req.valid.params.id, req.valid.body.workflowId));
}

export async function impact(req, res) {
  res.json(await service.getImpact(req.user.team, req.valid.params.id));
}
