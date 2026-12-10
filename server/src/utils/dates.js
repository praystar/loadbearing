import { env } from '../config/env.js';

/** Today's calendar date as YYYY-MM-DD in the app's timezone. */
export function today(now = new Date(), timeZone = env.timezone) {
  // The Swedish locale formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('sv-SE', { timeZone }).format(now);
}

/** Adds days to a YYYY-MM-DD string. UTC avoids daylight-saving surprises. */
export function addDays(date, days) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
