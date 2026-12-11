import { createHash, randomBytes } from 'node:crypto';
import { Session } from '../models/Session.js';
import { Team } from '../models/Team.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { hashPassword, passwordMatches } from '../utils/password.js';

export const SESSION_LENGTH_MS = 30 * 24 * 60 * 60 * 1000;

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

// Compared against when the email is unknown, so both kinds of failure take as long.
const unusedHash = hashPassword(randomBytes(16).toString('hex'));

export async function describeAccount({ _id, name, email, team: teamId }) {
  const team = teamId && (await Team.findById(teamId).lean());
  return {
    _id,
    name,
    email,
    team: team ? { _id: team._id, name: team.name, isOwner: team.owner.equals(_id) } : null,
  };
}

export async function signUp({ name, email, password }) {
  const passwordHash = await hashPassword(password);
  try {
    return await User.create({ name, email, passwordHash });
  } catch (error) {
    // The unique index decides, so two requests at once cannot both succeed.
    if (error.code !== 11000) throw error;
    throw AppError.conflict('EMAIL_TAKEN', 'This email already has an account. Log in instead.');
  }
}

export async function checkLogIn({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash').lean();
  const matches = await passwordMatches(password, user?.passwordHash ?? (await unusedHash));
  if (!user || !matches) {
    throw AppError.unauthorized('WRONG_LOGIN', 'That email and password do not match.');
  }
  return user;
}

/** Returns the token for the cookie. It is not kept anywhere else. */
export async function startSession(user) {
  const token = randomBytes(32).toString('base64url');
  await Session.create({
    tokenHash: hashToken(token),
    user: user._id,
    expiresAt: new Date(Date.now() + SESSION_LENGTH_MS),
  });
  return token;
}

export async function findSession(token) {
  // MongoDB can be a minute late removing expired sessions, so the date is checked here too.
  const session = await Session.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  }).lean();
  const user = session && (await User.findById(session.user).lean());
  return user ? { session, user } : null;
}

export async function endSession(token) {
  await Session.deleteOne({ tokenHash: hashToken(token) });
}

export async function rename(user, name) {
  await User.updateOne({ _id: user._id }, { name });
  return describeAccount({ ...user, name });
}

export async function changePassword(user, session, { currentPassword, password }) {
  const { passwordHash } = await User.findById(user._id).select('+passwordHash').lean();
  if (!(await passwordMatches(currentPassword, passwordHash))) {
    throw AppError.badRequest('Some fields are invalid', [
      { field: 'currentPassword', message: 'This is not your current password' },
    ]);
  }
  await User.updateOne({ _id: user._id }, { passwordHash: await hashPassword(password) });
  // Whoever knew the old password should not stay signed in.
  await Session.deleteMany({ user: user._id, _id: { $ne: session._id } });
}
