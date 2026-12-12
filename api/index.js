// Vercel runs this file as one function for every /api request (see vercel.json).
// Locally the API runs from server/src/server.js instead.
import { createApp } from '../server/src/app.js';
import { connectDatabase } from '../server/src/config/db.js';
import { env } from '../server/src/config/env.js';

const app = createApp();
// One connection per running instance, reused by the requests it serves.
let connecting;

export default async function handler(req, res) {
  try {
    connecting ??= connectDatabase(env.mongoUri);
    await connecting;
  } catch (error) {
    connecting = undefined;
    console.error(`Could not connect to MongoDB: ${error.message}`);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: { code: 'DATABASE_DOWN', message: 'The database is not reachable. Try again soon.' } }));
    return;
  }
  return app(req, res);
}
