import { Assumption } from '../models/Assumption.js';
import { Decision } from '../models/Decision.js';
import { AppError } from '../utils/AppError.js';
import { loadRegister, matches } from './registerService.js';
import { assertMember } from './teamService.js';

/** Impact and history are left out of lists to keep them small. */
export const summarise = ({ impact, checks, ...assumption }) => assumption;

export async function listAssumptions(team, { search, state }) {
  const { assumptions } = await loadRegister(team);
  return assumptions
    .filter((item) => !state || item.state === state)
    .filter((item) => matches(search, item.statement, item.owner, item.signpost))
    .map(summarise);
}

async function findInRegister(team, id) {
  const { assumptions } = await loadRegister(team);
  const assumption = assumptions.find(({ _id }) => String(_id) === id.toLowerCase());
  if (!assumption) throw AppError.notFound('Assumption');
  return assumption;
}

export async function getAssumption(team, id) {
  const { impact, ...assumption } = await findInRegister(team, id);
  return assumption;
}

export async function getImpact(team, id) {
  return (await findInRegister(team, id)).impact;
}

export async function createAssumption(team, data) {
  await assertMember(team, data.ownerId);
  const { _id } = await Assumption.create({ ...data, team });
  return getAssumption(team, String(_id));
}

async function update(team, id, change) {
  const updated = await Assumption.findOneAndUpdate({ _id: id, team }, change, { runValidators: true });
  if (!updated) throw AppError.notFound('Assumption');
  return getAssumption(team, id);
}

export async function updateAssumption(team, id, data) {
  await assertMember(team, data.ownerId);
  return update(team, id, { $set: data });
}

export function addCheck(user, id, { result, note, reviewBy }) {
  const status = result === 'broke' ? 'broken' : 'holding';
  // One atomic update, so two people checking at once cannot lose an entry.
  return update(user.team, id, {
    $set: { status, ...(reviewBy && { reviewBy }) },
    $push: { checks: { result, note, by: user.name, at: new Date() } },
  });
}

export async function deleteAssumption(team, id) {
  if (await Decision.exists({ team, assumptions: id })) {
    throw AppError.conflict('IN_USE', 'A decision rests on this assumption. Unlink it there first.');
  }
  if (!(await Assumption.findOneAndDelete({ _id: id, team }))) throw AppError.notFound('Assumption');
}
