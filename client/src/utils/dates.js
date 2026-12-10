/** The user's calendar date as YYYY-MM-DD, optionally some days from now. */
export function localDate(daysFromNow = 0, now = new Date()) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysFromNow);
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatTime = (timestamp) => format.format(new Date(timestamp));
/** "2026-12-10" becomes "10 Dec 2026". The added time keeps it on the same local day. */
export const formatDay = (day) => formatTime(`${day}T00:00:00`);
