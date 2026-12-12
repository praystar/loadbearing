import { Assumption } from '../models/Assumption.js';
import { Decision } from '../models/Decision.js';
import { Workflow } from '../models/Workflow.js';
import { AppError } from '../utils/AppError.js';
import { loadRegister, matches } from './registerService.js';
import { deleteRepairs, latestRepairs, presentRepair, startRepair } from './repairService.js';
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
  const { impact, workflowId, ...assumption } = await findInRegister(team, id);
  const [workflow, repairs] = await Promise.all([
    workflowId && Workflow.findOne({ _id: workflowId, team }, 'name ownerId').lean(),
    latestRepairs(team, [assumption._id]),
  ]);
  return {
    ...assumption,
    workflow: workflow ?? null,
    repair: presentRepair(repairs.get(String(assumption._id))),
  };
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

export async function addCheck(user, id, { result, note, reviewBy }) {
  const status = result === 'broke' ? 'broken' : 'holding';
  // One atomic update, so two people checking at once cannot lose an entry.
  const checked = await Assumption.findOneAndUpdate(
    { _id: id, team: user.team },
    {
      $set: { status, ...(reviewBy && { reviewBy }) },
      $push: { checks: { result, note, by: user.name, at: new Date() } },
    },
    { runValidators: true, returnDocument: 'after' },
  ).lean();
  if (!checked) throw AppError.notFound('Assumption');
  if (result === 'broke') await startRepair(user, checked);
  return getAssumption(user.team, id);
}

/**
 * Only the person who wrote a workflow links it. Unlinking is open to them and to the
 * assumption's owner, so an owner is never stuck with someone else's checklist.
 */
export async function linkWorkflow(user, id, workflowId) {
  const assumption = await Assumption.findOne({ _id: id, team: user.team }).lean();
  if (!assumption) throw AppError.notFound('Assumption');

  if (workflowId) {
    const workflow = await Workflow.findOne({ _id: workflowId, team: user.team }).lean();
    if (!workflow) throw AppError.notFound('Workflow');
    if (!workflow.ownerId.equals(user._id)) {
      throw AppError.forbidden('NOT_YOUR_WORKFLOW', 'You can only link a workflow you wrote.');
    }
  } else if (assumption.workflowId && !assumption.ownerId.equals(user._id)) {
    const linked = await Workflow.findById(assumption.workflowId, 'ownerId').lean();
    if (linked && !linked.ownerId.equals(user._id)) {
      throw AppError.forbidden(
        'NOT_YOUR_WORKFLOW',
        'Only the assumption owner or the workflow writer can unlink it.',
      );
    }
  }
  return update(user.team, id, { $set: { workflowId: workflowId ?? null } });
}

export async function deleteAssumption(team, id) {
  if (await Decision.exists({ team, assumptions: id })) {
    throw AppError.conflict('IN_USE', 'A decision rests on this assumption. Unlink it there first.');
  }
  if (!(await Assumption.findOneAndDelete({ _id: id, team }))) throw AppError.notFound('Assumption');
  await deleteRepairs(team, id);
}
