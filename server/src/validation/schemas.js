import { z } from 'zod';
import { CLOSE_HOUR, MAX_HOURS_PER_BOOKING, OPEN_HOUR } from '../config/bookingRules.js';
import { CATEGORIES, EQUIPMENT_STATUSES } from '../models/Equipment.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const date = z.iso.date('Use a real date in YYYY-MM-DD format');
const text = (label, max) =>
  z
    .string(`${label} is required`)
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);

export const idParams = z.object({ id: objectId });

export const equipmentBody = z.object({
  name: text('Name', 80),
  category: z.enum(CATEGORIES, 'Choose a valid category'),
  location: text('Location', 80),
  description: z.string().trim().max(500, 'Description must be 500 characters or fewer').default(''),
  status: z.enum(EQUIPMENT_STATUSES, 'Choose a valid status').default('available'),
});

export const equipmentQuery = z.object({
  search: z.string().trim().max(80).optional(),
  category: z.enum(CATEGORIES).optional(),
  status: z.enum(EQUIPMENT_STATUSES).optional(),
});

export const availabilityQuery = z.object({ date });

export const bookingBody = z
  .object({
    equipment: objectId,
    date,
    startHour: z.number('Choose a start time').int().min(OPEN_HOUR).max(CLOSE_HOUR - 1),
    endHour: z.number('Choose an end time').int().min(OPEN_HOUR + 1).max(CLOSE_HOUR),
    bookedBy: text('Your name', 60),
    purpose: text('Purpose', 200),
  })
  .refine((booking) => booking.endHour > booking.startHour, {
    path: ['endHour'],
    message: 'End time must be after start time',
  })
  .refine((booking) => booking.endHour - booking.startHour <= MAX_HOURS_PER_BOOKING, {
    path: ['endHour'],
    message: `Bookings can be at most ${MAX_HOURS_PER_BOOKING} hours`,
  });

export const bookingQuery = z.object({
  equipment: objectId.optional(),
  date: date.optional(),
  status: z.enum(['active', 'cancelled']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
