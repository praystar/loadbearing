// Reads server/.env when it exists; real environment variables take priority.
try {
  process.loadEnvFile(new URL('../../.env', import.meta.url));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/loadbearing',
  timezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
};
