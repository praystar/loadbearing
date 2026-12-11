import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Assumption } from '../src/models/Assumption.js';
import { Decision } from '../src/models/Decision.js';
import { Session } from '../src/models/Session.js';
import { Team } from '../src/models/Team.js';
import { User } from '../src/models/User.js';
import { addDays, today } from '../src/utils/dates.js';

const app = createApp();

/** A separate browser with its own cookies, signed out to begin with. */
export const browser = () => request.agent(app);

/** A browser signed in as `member`, who has a team. Most tests only need this one. */
export const api = browser();
export const member = {};

export const daysFromToday = (days) => addDays(today(), days);

/**
 * Each test file gets its own database, because node --test runs files in parallel.
 * The process id keeps two test runs at the same time apart.
 */
export async function openTestDatabase(name) {
  const base = process.env.MONGO_TEST_URI || 'mongodb://127.0.0.1:27017';
  await connectDatabase(`${base}/loadbearing_test_${name}_${process.pid}`);
  const { account } = await startTeam('Test team', { name: 'Asha' }, api);
  Object.assign(member, account);
}

export async function closeTestDatabase() {
  await mongoose.connection.dropDatabase();
  await disconnectDatabase();
}

export async function clearData() {
  await Promise.all([Assumption.deleteMany({}), Decision.deleteMany({})]);
}

export async function clearAccounts() {
  await Promise.all([clearData(), User.deleteMany({}), Session.deleteMany({}), Team.deleteMany({})]);
}

let people = 0;
export const signUpBody = (overrides = {}) => ({
  name: 'Asha',
  email: `person${(people += 1)}@example.com`,
  password: 'only used in tests',
  ...overrides,
});

export async function signUp(overrides, agent = browser()) {
  return { agent, account: await create('/api/account', signUpBody(overrides), agent) };
}

export async function startTeam(name, owner, agent) {
  const person = await signUp(owner, agent);
  await create('/api/team', { name }, person.agent);
  return person;
}

export const assumptionBody = (overrides = {}) => ({
  statement: 'Traffic stays under 50 requests per second',
  ownerId: member._id,
  confidence: 'medium',
  signpost: 'Weekly peak in the load balancer report',
  reviewBy: daysFromToday(30),
  ...overrides,
});

export const decisionBody = (overrides = {}) => ({
  title: 'Run one API server',
  choice: 'A single instance is enough for the first year.',
  ownerId: member._id,
  assumptions: [],
  dependsOn: [],
  ...overrides,
});

// Setup that fails should stop the test here, not somewhere confusing later on.
async function create(path, body, agent = api) {
  const response = await agent.post(path).send(body);
  if (response.status !== 201) throw new Error(JSON.stringify(response.body));
  return response.body;
}

export const addAssumption = (overrides) => create('/api/assumptions', assumptionBody(overrides));
export const addDecision = (overrides) => create('/api/decisions', decisionBody(overrides));

export const check = (assumption, body) =>
  api.post(`/api/assumptions/${assumption._id}/checks`).send(body);
export const breakIt = (assumption) =>
  check(assumption, { result: 'broke', note: 'Peak reached 80 per second' });
