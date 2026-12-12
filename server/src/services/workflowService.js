import { Assumption } from '../models/Assumption.js';
import { User } from '../models/User.js';
import { Workflow } from '../models/Workflow.js';
import { AppError } from '../utils/AppError.js';

async function present(user, workflows) {
  const owners = await User.find({ _id: { $in: workflows.map(({ ownerId }) => ownerId) } }, 'name').lean();
  const names = new Map(owners.map(({ _id, name }) => [String(_id), name]));
  return workflows.map(({ _id, name, steps, ownerId }) => ({
    _id,
    name,
    steps,
    ownerId,
    owner: names.get(String(ownerId)) ?? 'Unknown',
    isMine: user._id.equals(ownerId),
  }));
}

export async function listWorkflows(user) {
  const workflows = await Workflow.find({ team: user.team }).sort({ name: 1 }).lean();
  return present(user, workflows);
}

export async function createWorkflow(user, data) {
  const workflow = await Workflow.create({ ...data, team: user.team, ownerId: user._id });
  return (await present(user, [workflow.toObject()]))[0];
}

/** Only the person who wrote a workflow changes it. */
async function findOwn(user, id) {
  const workflow = await Workflow.findOne({ _id: id, team: user.team });
  if (!workflow) throw AppError.notFound('Workflow');
  if (!workflow.ownerId.equals(user._id)) {
    throw AppError.forbidden('NOT_YOUR_WORKFLOW', 'Only the person who wrote this workflow can change it.');
  }
  return workflow;
}

export async function updateWorkflow(user, id, data) {
  const workflow = await findOwn(user, id);
  workflow.set(data);
  await workflow.save();
  return (await present(user, [workflow.toObject()]))[0];
}

export async function deleteWorkflow(user, id) {
  await findOwn(user, id);
  await Workflow.deleteOne({ _id: id });
  // Repairs already started keep their own copy of the steps.
  await Assumption.updateMany({ team: user.team, workflowId: id }, { workflowId: null });
}
