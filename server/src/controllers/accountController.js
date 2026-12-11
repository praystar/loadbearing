import { clearSessionCookie, readSessionToken, setSessionCookie } from '../middleware/session.js';
import * as service from '../services/accountService.js';

async function signIn(res, user) {
  setSessionCookie(res, await service.startSession(user));
  return service.describeAccount(user);
}

export async function signUp(req, res) {
  const user = await service.signUp(req.valid.body);
  res.status(201).json(await signIn(res, user));
}

export async function logIn(req, res) {
  const user = await service.checkLogIn(req.valid.body);
  res.json(await signIn(res, user));
}

export async function logOut(req, res) {
  const token = readSessionToken(req);
  if (token) await service.endSession(token);
  clearSessionCookie(res);
  res.status(204).end();
}

export async function getOwn(req, res) {
  res.json(await service.describeAccount(req.user));
}

export async function rename(req, res) {
  res.json(await service.rename(req.user, req.valid.body.name));
}

export async function changePassword(req, res) {
  await service.changePassword(req.user, req.session, req.valid.body);
  res.status(204).end();
}
