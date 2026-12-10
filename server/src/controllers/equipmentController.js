import * as bookingService from '../services/bookingService.js';
import * as equipmentService from '../services/equipmentService.js';

// Express 5 forwards rejected promises to the error handler, so no try/catch here.

export async function list(req, res) {
  res.json(await equipmentService.listEquipment(req.valid.query));
}

export async function getOne(req, res) {
  res.json(await equipmentService.getEquipment(req.valid.params.id));
}

export async function create(req, res) {
  res.status(201).json(await equipmentService.createEquipment(req.valid.body));
}

export async function update(req, res) {
  res.json(await equipmentService.updateEquipment(req.valid.params.id, req.valid.body));
}

export async function remove(req, res) {
  await equipmentService.deleteEquipment(req.valid.params.id);
  res.status(204).end();
}

export async function availability(req, res) {
  const { params, query } = req.valid;
  res.json(await bookingService.getAvailability(params.id, query.date));
}
