// Adds sample data. Refuses to touch a database that has data unless given --reset.
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { Assumption } from '../src/models/Assumption.js';
import { Decision } from '../src/models/Decision.js';
import { addDays, today } from '../src/utils/dates.js';

// The story: a small team building a food ordering app. One early traffic assumption has broken.
const now = today();
const inDays = (days) => addDays(now, days);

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

await connectDatabase(env.mongoUri);
try {
  const hasData = (await Assumption.exists({})) || (await Decision.exists({}));
  if (hasData && !process.argv.includes('--reset')) {
    console.error('The database already has data. Run "npm run seed -- --reset" to replace it.');
    process.exitCode = 1;
  } else {
    await Decision.deleteMany({});
    await Assumption.deleteMany({});

    const ids = {};
    for (const [key, data] of Object.entries(assumptions)) {
      ids[key] = (await Assumption.create(data))._id;
    }
    for (const { key, assumptions: restsOn = [], dependsOn = [], ...data } of decisions) {
      const links = {
        assumptions: restsOn.map((name) => ids[name]),
        dependsOn: dependsOn.map((name) => ids[name]),
      };
      ids[key] = (await Decision.create({ ...data, ...links }))._id;
    }
    console.log(`Added ${Object.keys(assumptions).length} assumptions and ${decisions.length} decisions.`);
  }
} finally {
  await disconnectDatabase();
}
