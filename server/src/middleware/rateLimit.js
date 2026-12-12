import { AppError } from '../utils/AppError.js';

/**
 * Allows `limit` requests per key in each window of `windowMs`, then answers 429 until the window ends.
 * With `failuresOnly`, only responses of 400 and up count, so people who get it right are never held back.
 * Counts live in this process's memory: enough for one server, approximate when there are several.
 */
export function rateLimit({ limit, windowMs, key = (req) => req.ip, failuresOnly = false, now = Date.now }) {
  const windows = new Map();

  const forget = (time) => {
    for (const [name, window] of windows) if (window.resetAt <= time) windows.delete(name);
  };

  return function limitRequests(req, res, next) {
    const time = now();
    const name = key(req);
    let window = windows.get(name);
    if (!window || window.resetAt <= time) {
      if (windows.size >= 10_000) forget(time);
      window = { count: 0, resetAt: time + windowMs };
      windows.set(name, window);
    }

    if (window.count >= limit) {
      res.set('Retry-After', String(Math.ceil((window.resetAt - time) / 1000)));
      throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Wait a few minutes and try again.');
    }

    if (failuresOnly) {
      res.on('finish', () => {
        if (res.statusCode >= 400) window.count += 1;
      });
    } else {
      window.count += 1;
    }
    next();
  };
}
