import { Link } from 'react-router';

/** The decisions reached from one decision, or straight from the assumption when there is none. */
function Branch({ impact, parentId }) {
  const reached = impact.filter(({ path }) => path.at(-2)?._id === parentId);
  if (!reached.length) return null;
  return (
    <ol className="impact">
      {reached.map(({ decision, path }) => (
        <li key={decision._id}>
          <Link to={`/decisions/${decision._id}`}>{decision.title}</Link>
          <span className="meta">
            {path.length === 1 ? 'Rests on it directly' : `Through “${path.at(-2).title}”`}
            {' · '}
            {decision.owner}
          </span>
          <Branch impact={impact} parentId={decision._id} />
        </li>
      ))}
    </ol>
  );
}

/** Each affected decision, drawn under the one that passes the risk to it. */
export function ImpactList({ impact }) {
  return <Branch impact={impact} />;
}
