// Adds sample data. Refuses to touch a database that has data unless given --reset.
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { Assumption } from '../src/models/Assumption.js';
import { Decision } from '../src/models/Decision.js';
import { Invitation } from '../src/models/Invitation.js';
import { Repair } from '../src/models/Repair.js';
import { Session } from '../src/models/Session.js';
import { Team } from '../src/models/Team.js';
import { User } from '../src/models/User.js';
import { Workflow } from '../src/models/Workflow.js';
import { signUp } from '../src/services/accountService.js';
import { joinTeam, startTeam } from '../src/services/teamService.js';
import { addDays, today } from '../src/utils/dates.js';

// The story: a small team building a food ordering app. One early traffic assumption has broken.
const now = today();
const inDays = (days) => addDays(now, days);

// Made-up accounts for trying the app locally. They all share this password.
const DEMO_PASSWORD = 'orders-demo-1';
const people = ['Asha', 'Rahul', 'Meera', 'Kabir'];
const emailOf = (name) => `${name.toLowerCase()}@example.com`;

const assumptions = {
  traffic: {
    statement: 'Traffic stays under 50 requests per second',
    owner: 'Asha',
    confidence: 'medium',
    signpost: 'Weekly peak in the load balancer report goes above 40',
    reviewBy: inDays(20),
    status: 'broken',
    checks: [
      { result: 'held', note: 'Peak was 22 per second.', by: 'Asha', at: new Date(`${inDays(-40)}T09:00:00Z`) },
      { result: 'broke', note: 'The festival offer pushed the peak to 85 per second.', by: 'Asha', at: new Date(`${inDays(-2)}T09:00:00Z`) },
    ],
  },
  team: {
    statement: 'The backend team stays at three people or fewer',
    owner: 'Rahul',
    confidence: 'high',
    signpost: 'A new backend role is approved',
    reviewBy: inDays(75),
  },
  payments: {
    statement: 'The payment provider keeps its free test mode',
    owner: 'Meera',
    confidence: 'high',
    signpost: 'An email about pricing or plan changes',
    reviewBy: inDays(-6),
  },
  region: {
    statement: 'All customers are in one country',
    owner: 'Kabir',
    confidence: 'low',
    signpost: 'Sales signs a restaurant abroad',
    reviewBy: inDays(9),
  },
};

// Each decision comes after the ones it depends on.
const decisions = [
  {
    key: 'server',
    title: 'Run a single API server',
    choice: 'One instance handles the expected load and keeps deployment simple.',
    owner: 'Rahul',
    assumptions: ['traffic'],
  },
  {
    key: 'sessions',
    title: 'Keep sessions in server memory',
    choice: 'With only one server there is no need for a shared session store.',
    owner: 'Asha',
    dependsOn: ['server'],
  },
  {
    key: 'carts',
    title: 'Store carts in the session',
    choice: 'Carts are short-lived, so they do not need their own collection.',
    owner: 'Meera',
    dependsOn: ['sessions'],
  },
  {
    key: 'monolith',
    title: 'Keep the backend as one codebase',
    choice: 'A small team moves faster without service boundaries.',
    owner: 'Rahul',
    assumptions: ['team'],
  },
  {
    key: 'paymentTests',
    title: 'Test payments against the provider sandbox',
    choice: 'The sandbox is closer to production than a mock we would write.',
    owner: 'Meera',
    assumptions: ['payments'],
  },
  {
    key: 'currency',
    title: 'Store prices in one currency',
    choice: 'Amounts are whole paise, with no currency field.',
    owner: 'Kabir',
    assumptions: ['region'],
  },
  {
    key: 'invoices',
    title: 'Use one invoice template',
    choice: 'One tax format covers every order.',
    owner: 'Kabir',
    assumptions: ['region'],
    dependsOn: ['currency'],
  },
];

/** The first person starts the team and the others join it, as they would in the app. */
async function addTeam() {
  const ids = {};
  let team;
  for (const name of people) {
    // A plain object, like the API passes: spreading a Mongoose document loses its _id.
    const user = (await signUp({ name, email: emailOf(name), password: DEMO_PASSWORD })).toObject();
    // Only the owner's view of the team carries the invite code, so keep that one.
    if (team) await joinTeam(user, team.inviteCode);
    else team = await startTeam(user, 'Food orders');
    ids[name] = user._id;
  }
  return { team: team._id, ids };
}

async function addRecords({ team, ids: userIds }) {
  const ids = {};
  for (const [key, { owner, ...data }] of Object.entries(assumptions)) {
    ids[key] = (await Assumption.create({ ...data, team, ownerId: userIds[owner] }))._id;
  }
  for (const { key, owner, assumptions: restsOn = [], dependsOn = [], ...data } of decisions) {
    const links = {
      assumptions: restsOn.map((name) => ids[name]),
      dependsOn: dependsOn.map((name) => ids[name]),
    };
    ids[key] = (await Decision.create({ ...data, ...links, team, ownerId: userIds[owner] }))._id;
  }
}

const models = [Repair, Workflow, Decision, Assumption, Invitation, Session, Team, User];

await connectDatabase(env.mongoUri);
try {
  const found = await Promise.all(models.map((model) => model.exists({})));
  if (found.some(Boolean) && !process.argv.includes('--reset')) {
    console.error('The database already has data. Run "npm run seed -- --reset" to replace it,');
    console.error('which deletes every account, team and record in it.');
    process.exitCode = 1;
  } else {
    for (const model of models) await model.deleteMany({});
    await addRecords(await addTeam());
    console.log(`Added ${Object.keys(assumptions).length} assumptions and ${decisions.length} decisions.`);
    console.log(`Log in as ${emailOf(people[0])} with the password ${DEMO_PASSWORD}`);
  }
} finally {
  await disconnectDatabase();
}
