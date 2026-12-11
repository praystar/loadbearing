import { wouldCreateCycle } from '../domain/graph.js';
import { Assumption } from '../models/Assumption.js';
import { Decision } from '../models/Decision.js';
import { AppError } from '../utils/AppError.js';
import { summarise as summariseAssumption } from './assumptionService.js';
import { loadRegister, matches } from './registerService.js';

const summarise = ({ _id, title, owner, status, health }) => ({ _id, title, owner, status, health });
const has = (ids, id) => ids.some((other) => String(other) === String(id));

export async function listDecisions({ search, health }) {
  const { decisions } = await loadRegister();
  return decisions
    .filter((item) => !health || item.health === health)
    .filter((item) => matches(search, item.title, item.owner, item.choice));
}

export async function getDecision(id) {
  const { assumptions, decisions } = await loadRegister();
  const decision = decisions.find(({ _id }) => String(_id) === id.toLowerCase());
  if (!decision) throw AppError.notFound('Decision');

  const attention = assumptions
    .filter(({ state }) => state === 'broken' || state === 'overdue')
    .flatMap((assumption) => assumption.impact
      .filter(({ decision: affected }) => String(affected._id) === String(decision._id))
      .map(({ path }) => ({ assumption: summariseAssumption(assumption), path })));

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
async function assertLinksExist({ assumptions, dependsOn }) {
  const [assumptionCount, decisionCount] = await Promise.all([
    Assumption.countDocuments({ _id: { $in: assumptions } }),
    Decision.countDocuments({ _id: { $in: dependsOn } }),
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

export async function createDecision(data) {
  await assertLinksExist(data);
  const { _id } = await Decision.create(data);
  return getDecision(String(_id));
}

export async function updateDecision(id, data) {
  await assertLinksExist(data);
  const decisions = await Decision.find({}, 'dependsOn').lean();
  if (wouldCreateCycle(id.toLowerCase(), data.dependsOn, decisions)) {
    throw AppError.conflict(
      'DEPENDENCY_LOOP',
      'These links would make the decision depend on itself.',
    );
  }
  const updated = await Decision.findByIdAndUpdate(id, data, { runValidators: true });
  if (!updated) throw AppError.notFound('Decision');
  return getDecision(id);
}

export async function deleteDecision(id) {
  if (await Decision.exists({ dependsOn: id })) {
    throw AppError.conflict(
      'IN_USE',
      'Another decision depends on this one. Mark it as superseded instead.',
    );
  }
  if (!(await Decision.findByIdAndDelete(id))) throw AppError.notFound('Decision');
}
