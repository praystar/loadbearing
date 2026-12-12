import { randomBytes } from 'node:crypto';
import { Team } from '../models/Team.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { publish } from './teamEvents.js';

const newInviteCode = () => randomBytes(18).toString('base64url');
const alreadyInTeam = () =>
  AppError.conflict('ALREADY_IN_TEAM', 'You are already in a team. Leave it first to join another.');

export async function getTeam(user) {
  const [team, members] = await Promise.all([
    Team.findById(user.team).lean(),
    User.find({ team: user.team }, 'name email').sort({ name: 1 }).lean(),
  ]);
  return {
    _id: team._id,
    name: team.name,
    inviteCode: team.inviteCode,
    isOwner: team.owner.equals(user._id),
    members: members.map((member) => ({ ...member, isOwner: team.owner.equals(member._id) })),
  };
}

/** Only succeeds for someone without a team, even if two requests arrive together. */
async function enterTeam(user, teamId) {
  const { modifiedCount } = await User.updateOne({ _id: user._id, team: null }, { team: teamId });
  return modifiedCount === 1;
}

export async function startTeam(user, name) {
  const team = await Team.create({ name, owner: user._id, inviteCode: newInviteCode() });
  if (!(await enterTeam(user, team._id))) {
    await Team.deleteOne({ _id: team._id });
    throw alreadyInTeam();
  }
  return getTeam({ ...user, team: team._id });
}

export async function findInvite(code) {
  const team = await Team.findOne({ inviteCode: code }).lean();
  if (!team) throw AppError.notFound('Invite');
  return team;
}

export async function joinTeam(user, code) {
  const team = await findInvite(code);
  if (!(await enterTeam(user, team._id))) throw alreadyInTeam();
  publish(team._id, 'member-joined', { name: user.name });
  return getTeam({ ...user, team: team._id });
}

async function isOwner(user) {
  return Boolean(await Team.exists({ _id: user.team, owner: user._id }));
}

export async function replaceInvite(user) {
  if (!(await isOwner(user))) {
    throw AppError.forbidden('OWNER_ONLY', 'Only the team owner can replace the invite link.');
  }
  await Team.updateOne({ _id: user.team }, { inviteCode: newInviteCode() });
  return getTeam(user);
}

/** The owner removes someone, or a member leaves. */
export async function removeMember(user, memberId) {
  const isSelf = user._id.equals(memberId);
  const byOwner = await isOwner(user);
  if (isSelf && byOwner) {
    throw AppError.conflict('OWNER_CANNOT_LEAVE', 'You own this team, so you cannot leave it.');
  }
  if (!isSelf && !byOwner) {
    throw AppError.forbidden('OWNER_ONLY', 'Only the team owner can remove people.');
  }
  const removed = await User.findOneAndUpdate({ _id: memberId, team: user.team }, { team: null }).lean();
  if (!removed) throw AppError.notFound('Member');
  publish(user.team, 'member-left', { name: removed.name, userId: removed._id });
  // Someone who was removed may still have the link.
  if (!isSelf) await Team.updateOne({ _id: user.team }, { inviteCode: newInviteCode() });
}

/** Records can only be given to someone who is in the team now. */
export async function assertMember(team, userId) {
  if (!(await User.exists({ _id: userId, team }))) {
    throw AppError.badRequest('Some fields are invalid', [
      { field: 'ownerId', message: 'Choose someone in your team' },
    ]);
  }
}
