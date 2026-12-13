import { env } from '../config/env.js';
import { Invitation } from '../models/Invitation.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { sendMail } from './mailer.js';
import { assertOwner, newInviteCode } from './teamService.js';

const LIFETIME_DAYS = 7;
const shown = ({ _id, email, createdAt, expiresAt }) => ({ _id, email, createdAt, expiresAt });
const linkTo = (code) => `${env.appUrl}/join/${code}`;

/** Sending to the same address again gives a new link and a new week, and ends the old link. */
export async function inviteByEmail(user, email) {
  const team = await assertOwner(user, 'Only the team owner can invite people.');
  if (await User.exists({ email, team: team._id })) {
    throw AppError.conflict('ALREADY_MEMBER', `${email} is already in this team.`);
  }
  const expiresAt = new Date(Date.now() + LIFETIME_DAYS * 86_400_000);
  const invitation = await Invitation.findOneAndUpdate(
    { team: team._id, email },
    { code: newInviteCode(), invitedBy: user._id, expiresAt },
    { upsert: true, returnDocument: 'after', runValidators: true },
  ).lean();
  const link = linkTo(invitation.code);
  return { invitation: shown(invitation), emailed: await emailInvitation(user, team, email, link, expiresAt), link };
}

/** The invitation stands even if the email does not go, because the owner can send the link. */
async function emailInvitation(user, team, to, link, expiresAt) {
  try {
    await sendMail({
      to,
      subject: `${user.name} invited you to ${team.name} on Loadbearing`,
      text: [
        `${user.name} invited you to join ${team.name} on Loadbearing,`,
        'where the team keeps its assumptions and the decisions that rest on them.',
        '',
        `Join here: ${link}`,
        '',
        `Use this email address (${to}) to sign up or log in. The link works until ${expiresAt.toDateString()}.`,
      ].join('\n'),
    });
    return true;
  } catch (error) {
    console.warn(`Invitation email to the team ${team._id} was not sent: ${error.message}`);
    return false;
  }
}

export async function listInvitations(user) {
  await assertOwner(user, 'Only the team owner can see invitations.');
  const invitations = await Invitation.find({ team: user.team, expiresAt: { $gt: new Date() } })
    .sort({ createdAt: -1 })
    .lean();
  return invitations.map(shown);
}

export async function cancelInvitation(user, id) {
  await assertOwner(user, 'Only the team owner can cancel invitations.');
  const { deletedCount } = await Invitation.deleteOne({ _id: id, team: user.team });
  if (!deletedCount) throw AppError.notFound('Invitation');
}
