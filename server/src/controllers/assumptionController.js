import * as service from '../services/assumptionService.js';

// Express 5 forwards rejected promises to the error handler, so no try/catch here.

export async function list(req, res) {
  res.json(await service.listAssumptions(req.valid.query));
}

export async function getOne(req, res) {
  res.json(await service.getAssumption(req.valid.params.id));
}

export async function create(req, res) {
  res.status(201).json(await service.createAssumption(req.valid.body));
}

export async function update(req, res) {
  res.json(await service.updateAssumption(req.valid.params.id, req.valid.body));
}

export async function remove(req, res) {
  await service.deleteAssumption(req.valid.params.id);
  res.status(204).end();
}

export async function addCheck(req, res) {
  res.status(201).json(await service.addCheck(req.valid.params.id, req.valid.body));
}

export async function impact(req, res) {
  res.json(await service.getImpact(req.valid.params.id));
}
