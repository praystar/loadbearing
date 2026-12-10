import { Assumption } from '../models/Assumption.js';
import { Decision } from '../models/Decision.js';
import { AppError } from '../utils/AppError.js';
import { loadRegister, matches } from './registerService.js';

/** Impact and history are left out of lists to keep them small. */
export const summarise = ({ impact, checks, ...assumption }) => assumption;

export async function listAssumptions({ search, state }) {
  const { assumptions } = await loadRegister();
  return assumptions
    .filter((item) => !state || item.state === state)
    .filter((item) => matches(search, item.statement, item.owner, item.signpost))
    .map(summarise);
}

async function findInRegister(id) {
  const { assumptions } = await loadRegister();
  const assumption = assumptions.find(({ _id }) => String(_id) === id.toLowerCase());
  if (!assumption) throw AppError.notFound('Assumption');
  return assumption;
}

export async function getAssumption(id) {
  const { impact, ...assumption } = await findInRegister(id);
  return assumption;
}

export async function getImpact(id) {
  return (await findInRegister(id)).impact;
}

export async function createAssumption(data) {
  const { _id } = await Assumption.create(data);
  return getAssumption(String(_id));
}

async function update(id, change) {
  const updated = await Assumption.findByIdAndUpdate(id, change, { runValidators: true });
  if (!updated) throw AppError.notFound('Assumption');
  return getAssumption(id);
}

export function updateAssumption(id, data) {
  return update(id, { $set: data });
}

export function addCheck(id, { result, note, by, reviewBy }) {
  const status = result === 'broke' ? 'broken' : 'holding';
  // One atomic update, so two people checking at once cannot lose an entry.
  return update(id, {
    $set: { status, ...(reviewBy && { reviewBy }) },
    $push: { checks: { result, note, by, at: new Date() } },
  });
}

export async function deleteAssumption(id) {
  if (await Decision.exists({ assumptions: id })) {
    throw AppError.conflict('IN_USE', 'A decision rests on this assumption. Unlink it there first.');
  }
  if (!(await Assumption.findByIdAndDelete(id))) throw AppError.notFound('Assumption');
}
