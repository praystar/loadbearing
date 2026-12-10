import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { Equipment } from '../models/Equipment.js';

export async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  // Wait for the indexes: the unique booking index is what stops double-booking,
  // so the API must not accept requests before it exists.
  await Promise.all([Equipment.init(), Booking.init()]);
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
