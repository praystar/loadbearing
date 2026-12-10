import mongoose from 'mongoose';
import { Assumption } from '../models/Assumption.js';
import { Decision } from '../models/Decision.js';

export async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  // Wait for the collections and indexes, so the first request is not the one that builds them.
  await Promise.all([Assumption.init(), Decision.init()]);
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
