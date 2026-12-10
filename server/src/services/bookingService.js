import { CLOSE_HOUR, MAX_DAYS_AHEAD, OPEN_HOUR } from '../config/bookingRules.js';
import { Booking } from '../models/Booking.js';
import { AppError } from '../utils/AppError.js';
import { addDays, isPastSlot, labNow } from '../utils/labTime.js';
import { getEquipment } from './equipmentService.js';

const DUPLICATE_KEY = 11000;
const EQUIPMENT_FIELDS = 'name location';

const hoursBetween = (start, end) => Array.from({ length: end - start }, (_, i) => start + i);

export async function getAvailability(equipmentId, date) {
  await getEquipment(equipmentId);
  const bookings = await Booking.find({ equipment: equipmentId, date, status: 'active' }).lean();
  const now = labNow();

  return hoursBetween(OPEN_HOUR, CLOSE_HOUR).map((hour) => {
    const booking = bookings.find(({ slots }) => slots.includes(hour));
    let state = 'free';
    if (booking) state = 'booked';
    else if (isPastSlot(date, hour, now)) state = 'past';
    return { hour, state, bookedBy: booking?.bookedBy ?? null };
  });
}

export async function createBooking({ equipment: equipmentId, date, startHour, endHour, ...rest }) {
  const equipment = await getEquipment(equipmentId);
  if (equipment.status !== 'available') {
    const reason = equipment.status === 'retired' ? 'retired' : 'under maintenance';
    throw AppError.conflict('NOT_BOOKABLE', `${equipment.name} is ${reason} and cannot be booked`);
  }

  const now = labNow();
  if (isPastSlot(date, startHour, now)) {
    throw AppError.badRequest('Choose a time that has not started yet');
  }
  if (date > addDays(now.date, MAX_DAYS_AHEAD)) {
    throw AppError.badRequest(`Bookings open ${MAX_DAYS_AHEAD} days ahead`);
  }

  try {
    const booking = await Booking.create({
      ...rest,
      equipment: equipmentId,
      date,
      slots: hoursBetween(startHour, endHour),
    });
    return await booking.populate('equipment', EQUIPMENT_FIELDS);
  } catch (error) {
    // Insert first and let the unique index decide. Checking before inserting would
    // leave a gap in which another request could take the same hour.
    if (error.code === DUPLICATE_KEY) {
      throw AppError.conflict('SLOT_TAKEN', 'One or more of these hours has just been booked');
    }
    throw error;
  }
}

export async function listBookings({ page, limit, ...filter }) {
  const [items, total] = await Promise.all([
    Booking.find(filter)
      .sort({ date: -1, 'slots.0': -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('equipment', EQUIPMENT_FIELDS)
      .lean(),
    Booking.countDocuments(filter),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}

export async function cancelBooking(id) {
  const booking = await Booking.findById(id);
  if (!booking) throw AppError.notFound('Booking');
  if (booking.status === 'cancelled') {
    throw AppError.conflict('ALREADY_CANCELLED', 'This booking is already cancelled');
  }
  if (isPastSlot(booking.date, booking.slots[0])) {
    throw AppError.conflict('ALREADY_STARTED', 'Bookings cannot be cancelled after they start');
  }
  booking.status = 'cancelled';
  await booking.save();
  return booking.populate('equipment', EQUIPMENT_FIELDS);
}
