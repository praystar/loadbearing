import mongoose from 'mongoose';
import { Assumption } from '../models/Assumption.js';
import { Decision } from '../models/Decision.js';
import { Repair } from '../models/Repair.js';
import { Session } from '../models/Session.js';
import { Team } from '../models/Team.js';
import { User } from '../models/User.js';
import { Workflow } from '../models/Workflow.js';

export async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  // Wait for the collections and indexes, so the first request is not the one that builds them.
  await Promise.all([Assumption, Decision, Repair, Session, Team, User, Workflow].map((model) => model.init()));
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
