const LABELS = {
  holding: 'Holding',
  overdue: 'Overdue',
  broken: 'Broken',
  sound: 'Sound',
  unverified: 'Unverified',
  'at-risk': 'At risk',
  superseded: 'Superseded',
};

/** The word carries the meaning; colour only repeats it. */
export function Badge({ state }) {
  return <span className={`badge badge-${state}`}>{LABELS[state]}</span>;
}
