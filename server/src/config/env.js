// Reads server/.env when it exists; real environment variables take priority.
try {
  process.loadEnvFile(new URL('../../.env', import.meta.url));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/loadbearing',
  // How many proxies sit in front of the API. Vercel is one; set TRUST_PROXY elsewhere if needed.
  trustProxy: Number(process.env.TRUST_PROXY) || (process.env.VERCEL ? 1 : false),
  timezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  // Where links in emails point.
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  // Email stays off until SMTP_HOST is set. The password only ever comes from the environment.
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.MAIL_FROM || 'Loadbearing <no-reply@loadbearing.local>',
  },
  // AI drafting of workflows stays off until GEMINI_API_KEY is set. The key only ever comes from the environment.
  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  },
};
