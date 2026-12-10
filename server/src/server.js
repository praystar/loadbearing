import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';

try {
  await connectDatabase(env.mongoUri);
} catch (error) {
  console.error(`Could not connect to MongoDB: ${error.message}`);
  console.error('Check that MongoDB is running and MONGO_URI in server/.env is correct.');
  process.exit(1);
}

createApp().listen(env.port, (error) => {
  if (error) {
    console.error(`Could not start the API: ${error.message}`);
    process.exit(1);
  }
  console.log(`API ready on http://localhost:${env.port}`);
});
