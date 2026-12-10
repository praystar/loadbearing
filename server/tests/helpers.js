import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Assumption } from '../src/models/Assumption.js';
import { Decision } from '../src/models/Decision.js';
import { addDays, today } from '../src/utils/dates.js';

export const api = request(createApp());
export const daysFromToday = (days) => addDays(today(), days);

/**
 * Each test file gets its own database, because node --test runs files in parallel.
 * The process id keeps two test runs at the same time apart.
 */
export async function openTestDatabase(name) {
  const base = process.env.MONGO_TEST_URI || 'mongodb://127.0.0.1:27017';
  await connectDatabase(`${base}/loadbearing_test_${name}_${process.pid}`);
}

export async function closeTestDatabase() {
  await mongoose.connection.dropDatabase();
  await disconnectDatabase();
}

export async function clearData() {
  await Promise.all([Assumption.deleteMany({}), Decision.deleteMany({})]);
}

export const assumptionBody = (overrides = {}) => ({
  statement: 'Traffic stays under 50 requests per second',
  owner: 'Asha',
  confidence: 'medium',
  signpost: 'Weekly peak in the load balancer report',
  reviewBy: daysFromToday(30),
  ...overrides,
});

export const decisionBody = (overrides = {}) => ({
  title: 'Run one API server',
  choice: 'A single instance is enough for the first year.',
  owner: 'Rahul',
  assumptions: [],
  dependsOn: [],
  ...overrides,
});

// Setup that fails should stop the test here, not somewhere confusing later on.
async function create(path, body) {
  const response = await api.post(path).send(body);
  if (response.status !== 201) throw new Error(JSON.stringify(response.body));
  return response.body;
}

export const addAssumption = (overrides) => create('/api/assumptions', assumptionBody(overrides));
export const addDecision = (overrides) => create('/api/decisions', decisionBody(overrides));

export const check = (assumption, body) =>
  api.post(`/api/assumptions/${assumption._id}/checks`).send(body);
export const breakIt = (assumption) =>
  check(assumption, { result: 'broke', note: 'Peak reached 80 per second', by: 'Asha' });
