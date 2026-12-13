import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Invitation } from '../src/models/Invitation.js';
import { Team } from '../src/models/Team.js';
import { User } from '../src/models/User.js';

const run = promisify(execFile);
const seedScript = fileURLToPath(new URL('../scripts/seed.js', import.meta.url));
const base = process.env.MONGO_TEST_URI || 'mongodb://127.0.0.1:27017';
const uri = `${base}/loadbearing_test_seed_${process.pid}`;

const seed = (...args) =>
  run(process.execPath, [seedScript, ...args], { env: { ...process.env, MONGO_URI: uri } });

before(() => connectDatabase(uri));
after(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDatabase();
});

test('the example data puts all four people in one team', async () => {
  await seed('--reset');
  const users = await User.find().lean();
  assert.equal(users.length, 4);
  const team = await Team.findOne().lean();
  assert.ok(users.every((user) => String(user.team) === String(team._id)));
});

test('starting again also removes pending invitations', async () => {
  const team = await Team.findOne().lean();
  await Invitation.create({
    team: team._id,
    email: 'someone@example.com',
    code: 'left-over',
    invitedBy: team.owner,
    expiresAt: new Date(Date.now() + 86_400_000),
  });
  await seed('--reset');
  assert.equal(await Invitation.countDocuments(), 0);
});
