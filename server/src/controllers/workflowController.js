import * as service from '../services/workflowService.js';

export async function list(req, res) {
  res.json(await service.listWorkflows(req.user));
}

export async function create(req, res) {
  res.status(201).json(await service.createWorkflow(req.user, req.valid.body));
}

export async function update(req, res) {
  res.json(await service.updateWorkflow(req.user, req.valid.params.id, req.valid.body));
}

export async function remove(req, res) {
  await service.deleteWorkflow(req.user, req.valid.params.id);
  res.status(204).end();
}
