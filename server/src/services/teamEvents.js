/**
 * Live updates for people looking at a team. Kept in memory, which is enough for one
 * server process; several processes would need a shared channel such as Redis.
 */
const listeners = new Map();

export function subscribe(team, listener) {
  const key = String(team);
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(listener);
  return () => {
    listeners.get(key)?.delete(listener);
    if (!listeners.get(key)?.size) listeners.delete(key);
  };
}

export function publish(team, event, data) {
  for (const listener of listeners.get(String(team)) ?? []) listener(event, data);
}
