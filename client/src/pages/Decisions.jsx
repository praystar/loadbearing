import { Link, useSearchParams } from 'react-router';
import { queryString } from '../api.js';
import { Badge } from '../components/Badge.jsx';
import { Filters } from '../components/Filters.jsx';
import { PageState } from '../components/PageState.jsx';
import { useApi } from '../hooks/useApi.js';

const HEALTH = [['sound', 'Sound'], ['unverified', 'Unverified'], ['at-risk', 'At risk']];

function List({ decisions, filtered }) {
  if (!decisions.length) {
    return <p className="empty">{filtered ? 'Nothing matches these filters.' : 'No decisions yet.'}</p>;
  }
  return (
    <ul className="rows">
      {decisions.map(({ _id, title, owner, health, status, assumptions, dependsOn }) => (
        <li key={_id}>
          <Link to={`/decisions/${_id}`}>{title}</Link>
          <span className="meta">
            {owner} · assumptions: {assumptions.length} · earlier decisions: {dependsOn.length}
          </span>
          <Badge state={health ?? status} />
        </li>
      ))}
    </ul>
  );
}

export function Decisions() {
  const [params] = useSearchParams();
  const query = queryString({ search: params.get('search'), health: params.get('health') });
  const { data, error, reload } = useApi(`/decisions${query}`);

  return (
    <>
      <div className="page-head">
        <h1>Decisions</h1>
        <Link className="button primary" to="/decisions/new">Add decision</Link>
      </div>
      <Filters name="health" label="Health" options={HEALTH} searchLabel="Search decisions" />
      {data ? (
        <List decisions={data} filtered={Boolean(query)} />
      ) : (
        <PageState error={error} reload={reload} />
      )}
    </>
  );
}
