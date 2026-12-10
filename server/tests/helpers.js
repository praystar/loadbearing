import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Booking } from '../src/models/Booking.js';
import { Equipment } from '../src/models/Equipment.js';
import { addDays, labNow } from '../src/utils/labTime.js';

export const api = request(createApp());
export const daysFromToday = (days) => addDays(labNow().date, days);
export const tomorrow = daysFromToday(1);

/** Each test file gets its own database, because node --test runs files in parallel. */
export async function openTestDatabase(name) {
  const base = process.env.MONGO_TEST_URI || 'mongodb://127.0.0.1:27017';
  await connectDatabase(`${base}/labslot_test_${name}`);
}

export async function closeTestDatabase() {
  await mongoose.connection.dropDatabase();
  await disconnectDatabase();
}

export async function clearData() {
  await Promise.all([Equipment.deleteMany({}), Booking.deleteMany({})]);
}

export async function addEquipment(overrides = {}) {
  const response = await api.post('/api/equipment').send({
    name: 'Oscilloscope',
    category: 'Electronics',
    location: 'Lab 2',
    ...overrides,
  });
  return response.body;
}

export function book(equipment, overrides = {}) {
  return api.post('/api/bookings').send({
    equipment: equipment._id,
    date: tomorrow,
    startHour: 9,
    endHour: 11,
    bookedBy: 'Asha',
    purpose: 'Circuit test',
    ...overrides,
  });
}
