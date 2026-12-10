import { Link, useSearchParams } from 'react-router';
import { queryString } from '../api.js';
import { Badge } from '../components/Badge.jsx';
import { Filters } from '../components/Filters.jsx';
import { PageState } from '../components/PageState.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatDay } from '../utils/dates.js';

const STATES = [['holding', 'Holding'], ['overdue', 'Overdue'], ['broken', 'Broken']];

function List({ assumptions, filtered }) {
  if (!assumptions.length) {
    return <p className="empty">{filtered ? 'Nothing matches these filters.' : 'No assumptions yet.'}</p>;
  }
  return (
    <ul className="rows">
      {assumptions.map(({ _id, statement, owner, state, reviewBy, confidence, load }) => (
        <li key={_id}>
          <Link to={`/assumptions/${_id}`}>{statement}</Link>
          <span className="meta">
            {owner} · {confidence} confidence · review by {formatDay(reviewBy)} · holds up {load}
          </span>
          <Badge state={state} />
        </li>
      ))}
    </ul>
  );
}

export function Assumptions() {
  const [params] = useSearchParams();
  const query = queryString({ search: params.get('search'), state: params.get('state') });
  const { data, error, reload } = useApi(`/assumptions${query}`);

  return (
    <>
      <div className="page-head">
        <h1>Assumptions</h1>
        <Link className="button primary" to="/assumptions/new">Add assumption</Link>
      </div>
      <Filters name="state" label="State" options={STATES} searchLabel="Search assumptions" />
      {data ? (
        <List assumptions={data} filtered={Boolean(query)} />
      ) : (
        <PageState error={error} reload={reload} />
      )}
    </>
  );
}
