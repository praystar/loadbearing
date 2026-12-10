import { Booking } from '../models/Booking.js';
import { Equipment } from '../models/Equipment.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/escapeRegex.js';

const DUPLICATE_KEY = 11000;

function rethrowDuplicateName(error) {
  if (error.code === DUPLICATE_KEY) {
    throw AppError.conflict('NAME_TAKEN', 'Equipment with this name already exists');
  }
  throw error;
}

export function listEquipment({ search, category, status }) {
  const filter = {};
  if (category) filter.category = category;
  if (status) filter.status = status;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { location: pattern }, { description: pattern }];
  }
  return Equipment.find(filter).sort({ name: 1 }).lean();
}

export async function getEquipment(id) {
  const equipment = await Equipment.findById(id).lean();
  if (!equipment) throw AppError.notFound('Equipment');
  return equipment;
}

export function createEquipment(data) {
  return Equipment.create(data).catch(rethrowDuplicateName);
}

export async function updateEquipment(id, data) {
  const equipment = await Equipment.findByIdAndUpdate(id, data, {
    returnDocument: 'after',
    runValidators: true,
  }).catch(rethrowDuplicateName);
  if (!equipment) throw AppError.notFound('Equipment');
  return equipment;
}

export async function deleteEquipment(id) {
  await getEquipment(id);
  // Bookings refer to equipment, so deleting used equipment would orphan its history.
  if (await Booking.exists({ equipment: id })) {
    throw AppError.conflict(
      'HAS_BOOKINGS',
      'This equipment has booking history. Set its status to retired instead.',
    );
  }
  await Equipment.deleteOne({ _id: id });
}
