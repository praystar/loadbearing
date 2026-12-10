import { Link } from 'react-router';

/** Each affected decision, with how the risk reaches it. */
export function ImpactList({ impact }) {
  return (
    <ol className="impact">
      {impact.map(({ decision, path }) => (
        // Each step away from the assumption is indented, up to a limit that fits on a phone.
        <li key={decision._id} style={{ '--depth': Math.min(path.length - 1, 4) }}>
          <Link to={`/decisions/${decision._id}`}>{decision.title}</Link>
          <span className="meta">
            {path.length === 1 ? 'Rests on it directly' : `Through “${path.at(-2).title}”`}
            {' · '}
            {decision.owner}
          </span>
        </li>
      ))}
    </ol>
  );
}
