import { Booking } from '../models/Booking.js';
import { Equipment } from '../models/Equipment.js';
import { labNow } from '../utils/labTime.js';

const TOP_LIMIT = 5;

export async function getDashboard() {
  const { date: today } = labNow();

  const [statusCounts, todayBookings, upcomingCount, topEquipment] = await Promise.all([
    Equipment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Booking.find({ date: today, status: 'active' })
      .sort({ 'slots.0': 1 })
      .populate('equipment', 'name location')
      .lean(),
    Booking.countDocuments({ date: { $gt: today }, status: 'active' }),
    Booking.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$equipment', hours: { $sum: { $size: '$slots' } } } },
      { $sort: { hours: -1, _id: 1 } },
      { $limit: TOP_LIMIT },
      { $lookup: { from: 'equipment', localField: '_id', foreignField: '_id', as: 'equipment' } },
      { $unwind: '$equipment' },
      { $project: { name: '$equipment.name', hours: 1 } },
    ]),
  ]);

  const equipment = { available: 0, maintenance: 0, retired: 0 };
  for (const { _id, count } of statusCounts) equipment[_id] = count;

  return { today, equipment, todayBookings, upcomingCount, topEquipment };
}
