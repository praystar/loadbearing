import * as service from '../services/repairService.js';

export async function tick(req, res) {
  const { id, index } = req.valid.params;
  res.json(await service.tickStep(req.user, id, index, req.valid.body.done));
}

export async function resend(req, res) {
  res.json(await service.resendEmails(req.user, req.valid.params.id));
}
