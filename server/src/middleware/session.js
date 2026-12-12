import { findSession, SESSION_LENGTH_MS } from '../services/accountService.js';
import { AppError } from '../utils/AppError.js';

const COOKIE = 'session';
// Scripts cannot read the cookie, and other sites cannot make requests with it.
const options = {
  httpOnly: true,
  sameSite: 'lax',
  // Only sent over HTTPS once deployed.
  secure: process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL),
};

export const setSessionCookie = (res, token) =>
  res.cookie(COOKIE, token, { ...options, maxAge: SESSION_LENGTH_MS });
export const clearSessionCookie = (res) => res.clearCookie(COOKIE, options);
export const readSessionToken = (req) =>
  /(?:^|;\s*)session=([^;]+)/.exec(req.headers.cookie ?? '')?.[1];

export async function requireUser(req, _res, next) {
  const token = readSessionToken(req);
  const found = token && (await findSession(token));
  if (!found) throw AppError.unauthorized('NOT_SIGNED_IN', 'Log in to continue.');
  req.user = found.user;
  req.session = found.session;
  next();
}

/** Goes after requireUser. */
export function requireTeam(req, _res, next) {
  if (!req.user.team) throw AppError.forbidden('NO_TEAM', 'Start or join a team first.');
  next();
}
