import * as bookingService from '../services/bookingService.js';

export async function list(req, res) {
  res.json(await bookingService.listBookings(req.valid.query));
}

export async function create(req, res) {
  res.status(201).json(await bookingService.createBooking(req.valid.body));
}

export async function cancel(req, res) {
  res.json(await bookingService.cancelBooking(req.valid.params.id));
}
