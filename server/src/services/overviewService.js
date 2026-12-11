import { addDays } from '../utils/dates.js';
import { summarise } from './assumptionService.js';
import { loadRegister } from './registerService.js';

const DUE_SOON_DAYS = 14;
const LIST_LENGTH = 5;

const countBy = (items, key, labels) =>
  Object.fromEntries(labels.map((label) => [label, items.filter((item) => item[key] === label).length]));

export async function getOverview(team) {
  const { date, assumptions, decisions } = await loadRegister(team);
  const dueLimit = addDays(date, DUE_SOON_DAYS);

  return {
    assumptions: countBy(assumptions, 'state', ['holding', 'overdue', 'broken']),
    decisions: countBy(decisions, 'health', ['sound', 'unverified', 'at-risk']),
    broken: assumptions
      .filter(({ state }) => state === 'broken')
      .sort((a, b) => b.load - a.load)
      .map((item) => ({ ...summarise(item), impact: item.impact })),
    dueSoon: assumptions
      .filter(({ state, reviewBy }) => state !== 'broken' && reviewBy <= dueLimit)
      .sort((a, b) => a.reviewBy.localeCompare(b.reviewBy))
      .map(summarise),
    mostLoad: assumptions
      .filter(({ load }) => load > 0)
      .sort((a, b) => b.load - a.load)
      .slice(0, LIST_LENGTH)
      .map(summarise),
  };
}
