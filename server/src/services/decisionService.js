import { wouldCreateCycle } from '../domain/graph.js';
import { Assumption } from '../models/Assumption.js';
import { Decision } from '../models/Decision.js';
import { AppError } from '../utils/AppError.js';
import { summarise as summariseAssumption } from './assumptionService.js';
import { latestRepairs } from './repairService.js';
import { loadRegister, matches } from './registerService.js';
import { assertMember } from './teamService.js';

const summarise = ({ _id, title, owner, status, health }) => ({ _id, title, owner, status, health });
const has = (ids, id) => ids.some((other) => String(other) === String(id));

export async function listDecisions(team, { search, health }) {
  const { decisions } = await loadRegister(team);
  return decisions
    .filter((item) => !health || item.health === health)
    .filter((item) => matches(search, item.title, item.owner, item.choice));
}

/** How far the repair has got, for people who only see the decision. */
const progress = (repair) => repair && {
  _id: repair._id,
  status: repair.status,
  done: repair.steps.filter(({ doneAt }) => doneAt).length,
  total: repair.steps.length,
};

export async function getDecision(team, id) {
  const { assumptions, decisions } = await loadRegister(team);
  const decision = decisions.find(({ _id }) => String(_id) === id.toLowerCase());
  if (!decision) throw AppError.notFound('Decision');

  const reasons = assumptions
    .filter(({ state }) => state === 'broken' || state === 'overdue')
    .flatMap((assumption) => assumption.impact
      .filter(({ decision: affected }) => String(affected._id) === String(decision._id))
      .map(({ path }) => ({ assumption: summariseAssumption(assumption), path })));
  const repairs = await latestRepairs(team, reasons.map(({ assumption }) => assumption._id));
  const attention = reasons.map((reason) => ({
    ...reason,
    repair: progress(repairs.get(String(reason.assumption._id))),
  }));

  return {
    ...decision,
    assumptions: assumptions
      .filter(({ _id }) => has(decision.assumptions, _id))
      .map(summariseAssumption),
    attention,
    dependsOn: decisions.filter(({ _id }) => has(decision.dependsOn, _id)).map(summarise),
    dependents: decisions.filter(({ dependsOn }) => has(dependsOn, decision._id)).map(summarise),
  };
}

/** MongoDB has no foreign keys, so links are checked here. */
async function assertLinksExist(team, { assumptions, dependsOn }) {
  const [assumptionCount, decisionCount] = await Promise.all([
    Assumption.countDocuments({ team, _id: { $in: assumptions } }),
    Decision.countDocuments({ team, _id: { $in: dependsOn } }),
  ]);
  const details = [];
  if (assumptionCount !== assumptions.length) {
    details.push({ field: 'assumptions', message: 'One of these assumptions no longer exists' });
  }
  if (decisionCount !== dependsOn.length) {
    details.push({ field: 'dependsOn', message: 'One of these decisions no longer exists' });
  }
  if (details.length) throw AppError.badRequest('Some fields are invalid', details);
}

export async function createDecision(team, data) {
  await assertMember(team, data.ownerId);
  await assertLinksExist(team, data);
  const { _id } = await Decision.create({ ...data, team });
  return getDecision(team, String(_id));
}

export async function updateDecision(team, id, data) {
  await assertMember(team, data.ownerId);
  await assertLinksExist(team, data);
  const decisions = await Decision.find({ team }, 'dependsOn').lean();
  if (wouldCreateCycle(id.toLowerCase(), data.dependsOn, decisions)) {
    throw AppError.conflict(
      'DEPENDENCY_LOOP',
      'These links would make the decision depend on itself.',
    );
  }
  const updated = await Decision.findOneAndUpdate({ _id: id, team }, data, { runValidators: true });
  if (!updated) throw AppError.notFound('Decision');
  return getDecision(team, id);
}

export async function deleteDecision(team, id) {
  if (await Decision.exists({ team, dependsOn: id })) {
    throw AppError.conflict(
      'IN_USE',
      'Another decision depends on this one. Mark it as superseded instead.',
    );
  }
  if (!(await Decision.findOneAndDelete({ _id: id, team }))) throw AppError.notFound('Decision');
}
