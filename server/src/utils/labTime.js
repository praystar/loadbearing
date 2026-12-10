import { env } from '../config/env.js';

/** Current calendar date and hour in the lab's timezone. */
export function labNow(now = new Date(), timeZone = env.labTimezone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type).value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}

/** Adds days to a YYYY-MM-DD string. UTC avoids daylight-saving surprises. */
export function addDays(date, days) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function isPastSlot(date, hour, now = labNow()) {
  return date < now.date || (date === now.date && hour <= now.hour);
}
