/**
 * The core rule of the app: what is affected when an assumption breaks.
 * Pure functions with no database access, so they can be tested on plain objects.
 *
 * Decisions point at the assumptions they rest on and at earlier decisions they
 * depend on. Risk flows the other way, from a decision to those that depend on it.
 * Superseded decisions are no longer in force, so risk stops at them.
 */

const includesId = (ids, id) => ids.some((other) => String(other) === String(id));

/**
 * Lists every active decision the assumption holds up, nearest first.
 * `path` holds decision ids, from the one resting on the assumption to this one.
 */
export function findImpact(assumptionId, decisions) {
  const active = decisions.filter(({ status }) => status === 'active');
  const impact = active
    .filter(({ assumptions }) => includesId(assumptions, assumptionId))
    .map((decision) => ({ decision, path: [decision._id] }));
  const seen = new Set(impact.map(({ decision }) => String(decision._id)));

  // Breadth-first, so the first path found to a decision is the shortest.
  // The array grows while it is being read.
  for (const { decision: reached, path } of impact) {
    for (const next of active) {
      if (!seen.has(String(next._id)) && includesId(next.dependsOn, reached._id)) {
        seen.add(String(next._id));
        impact.push({ decision: next, path: [...path, next._id] });
      }
    }
  }
  return impact;
}

/** Would giving this decision these dependencies make it depend on itself? */
export function wouldCreateCycle(decisionId, dependsOn, decisions) {
  const dependencies = new Map(decisions.map((item) => [String(item._id), item.dependsOn]));
  const seen = new Set();
  const toVisit = dependsOn.map(String);

  while (toVisit.length) {
    const id = toVisit.pop();
    if (id === String(decisionId)) return true;
    if (!seen.has(id)) {
      seen.add(id);
      toVisit.push(...(dependencies.get(id) ?? []).map(String));
    }
  }
  return false;
}

/** Dates are YYYY-MM-DD strings, which sort in date order. */
export function assumptionState({ status, reviewBy }, today) {
  if (status === 'broken') return 'broken';
  return reviewBy < today ? 'overdue' : 'holding';
}

/** Maps each active decision's id to 'at-risk', 'unverified' or 'sound'. */
export function decisionHealth(decisions, assumptions, today) {
  const health = new Map();
  for (const { _id, status } of decisions) {
    if (status === 'active') health.set(String(_id), 'sound');
  }

  const mark = (state, label) => {
    for (const assumption of assumptions) {
      if (assumptionState(assumption, today) !== state) continue;
      for (const { decision } of findImpact(assumption._id, decisions)) {
        health.set(String(decision._id), label);
      }
    }
  };
  // Broken goes last so that it overrides overdue.
  mark('overdue', 'unverified');
  mark('broken', 'at-risk');
  return health;
}
