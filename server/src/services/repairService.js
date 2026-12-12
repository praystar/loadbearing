import { findImpact } from '../domain/graph.js';
import { env } from '../config/env.js';
import { Assumption } from '../models/Assumption.js';
import { Decision } from '../models/Decision.js';
import { Repair } from '../models/Repair.js';
import { User } from '../models/User.js';
import { Workflow } from '../models/Workflow.js';
import { AppError } from '../utils/AppError.js';
import { sendMail } from './mailer.js';

const DUPLICATE_KEY = 11000;

export const presentRepair = (repair) => {
  if (!repair) return null;
  const { _id, status, workflow, startedBy, createdAt, finishedAt, steps, emails } = repair;
  return {
    _id,
    status,
    workflow,
    startedBy,
    createdAt,
    finishedAt,
    steps: steps.map(({ text, doneBy, doneAt }) => ({ text, doneBy, doneAt })),
    emails: emails.map(({ name, reason, status: sent, error, at }) => ({ name, reason, status: sent, error, at })),
  };
};

/** The newest repair for each assumption, open or finished. */
export async function latestRepairs(team, assumptionIds) {
  const repairs = await Repair.find({ team, assumption: { $in: assumptionIds } })
    .sort({ createdAt: -1 })
    .lean();
  const latest = new Map();
  for (const repair of repairs) {
    const key = String(repair.assumption);
    if (!latest.has(key)) latest.set(key, repair);
  }
  return latest;
}

/** Who hears about a break: the assumption owner, then each owner of an affected decision. */
async function findRecipients(assumption, affected) {
  const reasons = new Map([[String(assumption.ownerId), 'assumption']]);
  for (const { decision } of affected) {
    const key = String(decision.ownerId);
    if (!reasons.has(key)) reasons.set(key, 'decision');
  }
  // People who have left the team are not told about its records.
  const people = await User.find({ _id: { $in: [...reasons.keys()] }, team: assumption.team }, 'name email').lean();
  return people.map((person) => ({ ...person, reason: reasons.get(String(person._id)) }));
}

function writeEmail(person, assumption, affected, repair) {
  const latest = assumption.checks.at(-1);
  const why = person.reason === 'assumption'
    ? 'You own this assumption.'
    : 'You own a decision that rests on it.';
  const decisions = affected.length
    ? affected.map(({ decision }) => `- ${decision.title}`).join('\n')
    : '- None right now';
  const steps = repair.steps.map(({ text }, index) => `${index + 1}. ${text}`).join('\n');
  return {
    to: person.email,
    subject: `Broken: "${assumption.statement}"`,
    text: [
      `Hello ${person.name},`,
      '',
      `${latest?.by ?? 'Someone'} marked "${assumption.statement}" as broken. ${why}`,
      latest ? `What they saw: ${latest.note}` : '',
      '',
      'Decisions affected:',
      decisions,
      '',
      `The repair checklist "${repair.workflow}" has started:`,
      steps,
      '',
      `Open it: ${env.appUrl}/assumptions/${assumption._id}`,
    ].join('\n'),
  };
}

async function deliver(person, message) {
  try {
    await sendMail(message);
    return { status: 'sent', error: null };
  } catch (error) {
    return { status: 'failed', error: error.message };
  }
}

/** Sends to everyone in `people` and records each result. A failure never throws. */
async function emailPeople(repair, assumption, people) {
  const decisions = await Decision.find({ team: assumption.team }).lean();
  const affected = findImpact(assumption._id, decisions);
  const recipients = people ?? (await findRecipients(assumption, affected));
  return Promise.all(recipients.map(async (person) => ({
    userId: person._id,
    name: person.name,
    reason: person.reason,
    ...(await deliver(person, writeEmail(person, assumption, affected, repair))),
    at: new Date(),
  })));
}

/**
 * Called after an assumption is marked broken. Starts its linked workflow unless a repair
 * is already open, then emails the people affected. The check is saved before this runs,
 * so nothing here can undo it.
 */
export async function startRepair(user, assumption) {
  if (!assumption.workflowId) return;
  const workflow = await Workflow.findOne({ _id: assumption.workflowId, team: user.team }).lean();
  if (!workflow) return;

  let repair;
  try {
    repair = await Repair.create({
      team: user.team,
      assumption: assumption._id,
      workflow: workflow.name,
      startedBy: user.name,
      steps: workflow.steps.map((text) => ({ text })),
    });
  } catch (error) {
    // Someone else's repair is already open, and they were told.
    if (error.code === DUPLICATE_KEY) return;
    throw error;
  }
  const emails = await emailPeople(repair, assumption);
  await Repair.updateOne({ _id: repair._id }, { emails });
}

export async function tickStep(user, id, index, done) {
  const step = `steps.${index}`;
  const repair = await Repair.findOneAndUpdate(
    { _id: id, team: user.team, status: 'open', [step]: { $exists: true } },
    { $set: { [`${step}.doneBy`]: done ? user.name : null, [`${step}.doneAt`]: done ? new Date() : null } },
    { returnDocument: 'after' },
  ).lean();
  if (!repair) {
    const existing = await Repair.findOne({ _id: id, team: user.team }).lean();
    if (!existing || index >= existing.steps.length) throw AppError.notFound('Step');
    throw AppError.conflict('REPAIR_FINISHED', 'This repair is finished, so its steps cannot change.');
  }
  if (repair.steps.some(({ doneAt }) => !doneAt)) return presentRepair(repair);

  // Only finishes if every step is still done, in case someone unticked one meanwhile.
  const finished = await Repair.findOneAndUpdate(
    { _id: id, status: 'open', steps: { $not: { $elemMatch: { doneAt: null } } } },
    { status: 'finished', finishedAt: new Date() },
    { returnDocument: 'after' },
  ).lean();
  return presentRepair(finished ?? repair);
}

/** Tries the failed emails again. */
export async function resendEmails(user, id) {
  const repair = await Repair.findOne({ _id: id, team: user.team }).lean();
  if (!repair) throw AppError.notFound('Repair');
  const failed = repair.emails.filter(({ status }) => status === 'failed');
  if (failed.length) {
    const assumption = await Assumption.findOne({ _id: repair.assumption, team: user.team }).lean();
    if (!assumption) throw AppError.notFound('Assumption');
    const people = await User.find({ _id: { $in: failed.map(({ userId }) => userId) }, team: user.team }, 'name email').lean();
    const reasons = new Map(failed.map(({ userId, reason }) => [String(userId), reason]));
    const results = await emailPeople(
      repair,
      assumption,
      people.map((person) => ({ ...person, reason: reasons.get(String(person._id)) })),
    );
    const byPerson = new Map(results.map((result) => [String(result.userId), result]));
    const emails = repair.emails.map((email) => byPerson.get(String(email.userId)) ?? email);
    await Repair.updateOne({ _id: id }, { emails });
  }
  return presentRepair(await Repair.findById(id).lean());
}

export async function deleteRepairs(team, assumptionId) {
  await Repair.deleteMany({ team, assumption: assumptionId });
}
