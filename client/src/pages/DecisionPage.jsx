import { Link, useParams } from 'react-router';
import { Badge } from '../components/Badge.jsx';
import { DeleteButton } from '../components/DeleteButton.jsx';
import { PageState } from '../components/PageState.jsx';
import { useApi } from '../hooks/useApi.js';

function LinkedDecisions({ decisions, empty }) {
  if (!decisions.length) return <p className="empty">{empty}</p>;
  return (
    <ul className="rows">
      {decisions.map(({ _id, title, owner, health, status }) => (
        <li key={_id}>
          <Link to={`/decisions/${_id}`}>{title}</Link>
          <span className="meta">{owner}</span>
          <Badge state={health ?? status} />
        </li>
      ))}
    </ul>
  );
}

function LinkedAssumptions({ assumptions }) {
  if (!assumptions.length) return <p className="empty">None directly.</p>;
  return (
    <ul className="rows">
      {assumptions.map(({ _id, statement, owner, state }) => (
        <li key={_id}>
          <Link to={`/assumptions/${_id}`}>{statement}</Link>
          <span className="meta">{owner}</span>
          <Badge state={state} />
        </li>
      ))}
    </ul>
  );
}

function Attention({ reasons }) {
  return (
    <ul className="rows">
      {reasons.map(({ assumption, path, repair }) => (
        <li key={assumption._id}>
          <Link to={`/assumptions/${assumption._id}`}>{assumption.statement}</Link>
          <span className="meta">
            Decision path: {path.map(({ title }) => title).join(' > ')}
          </span>
          {repair ? (
            <span className="meta">
              {repair.status === 'finished'
                ? 'Repair finished: waiting for a check'
                : `Repair under way: ${repair.done} of ${repair.total} steps done`}
            </span>
          ) : null}
          <Badge state={assumption.state} />
        </li>
      ))}
    </ul>
  );
}

export function DecisionPage() {
  const { id } = useParams();
  const { data, error, reload } = useApi(`/decisions/${id}`);
  if (!data) return <PageState error={error} reload={reload} />;

  return (
    <>
      <div className="page-head">
        <h1>{data.title}</h1>
        <Badge state={data.health ?? data.status} />
      </div>
      <div>
        <p className="reason">{data.choice}</p>
        <p className="meta">Owner: {data.owner}</p>
      </div>
      <section>
        <h2>Assumptions it rests on</h2>
        <LinkedAssumptions assumptions={data.assumptions} />
      </section>
      {data.attention.length > 0 && (
        <section>
          <h2>Why it needs attention</h2>
          <Attention reasons={data.attention} />
        </section>
      )}
      <div className="columns">
        <section>
          <h2>Depends on</h2>
          <LinkedDecisions decisions={data.dependsOn} empty="No earlier decisions." />
        </section>
        <section>
          <h2>Holds up</h2>
          <LinkedDecisions decisions={data.dependents} empty="Nothing depends on this." />
        </section>
      </div>
      <div className="actions">
        <Link className="button" to="edit">Edit</Link>
        <DeleteButton key={id} path={`/decisions/${id}`} listPath="/decisions" />
      </div>
    </>
  );
}
