import { assumptionState, decisionHealth, findImpact } from '../domain/graph.js';
import { Assumption } from '../models/Assumption.js';
import { Decision } from '../models/Decision.js';
import { User } from '../models/User.js';
import { today } from '../utils/dates.js';

/** Looked up by id and not by team, so people who have left still have a name. */
async function findOwnerNames(records) {
  const users = await User.find({ _id: { $in: records.map(({ ownerId }) => ownerId) } }, 'name').lean();
  return new Map(users.map(({ _id, name }) => [String(_id), name]));
}

/**
 * Reads everything a team has and works out the current state of each record.
 *
 * Risk can travel through any number of decisions, so it cannot be answered from one
 * document. A team's register is small (hundreds of records), which makes reading it
 * whole simpler and safer than keeping stored copies of each result up to date.
 */
export async function loadRegister(team) {
  const [assumptions, decisions] = await Promise.all([
    Assumption.find({ team }, '-team').sort({ statement: 1 }).lean(),
    Decision.find({ team }, '-team').sort({ title: 1 }).lean(),
  ]);
  const names = await findOwnerNames([...assumptions, ...decisions]);
  const ownerOf = ({ ownerId }) => names.get(String(ownerId)) ?? 'Unknown';
  const date = today();
  const health = decisionHealth(decisions, assumptions, date);
  const titles = new Map(decisions.map(({ _id, title }) => [String(_id), title]));

  return {
    date,
    assumptions: assumptions.map((assumption) => {
      const impact = findImpact(assumption._id, decisions).map(({ decision, path }) => ({
        decision: { _id: decision._id, title: decision.title, owner: ownerOf(decision) },
        path: path.map((id) => ({ _id: id, title: titles.get(String(id)) })),
      }));
      return {
        ...assumption,
        owner: ownerOf(assumption),
        state: assumptionState(assumption, date),
        load: impact.length,
        impact,
      };
    }),
    decisions: decisions.map((decision) => ({
      ...decision,
      owner: ownerOf(decision),
      health: health.get(String(decision._id)) ?? null,
    })),
  };
}

/** Case-insensitive match against any of the given texts. */
export function matches(search, ...texts) {
  const wanted = search?.toLowerCase();
  return !wanted || texts.some((text) => text.toLowerCase().includes(wanted));
}
