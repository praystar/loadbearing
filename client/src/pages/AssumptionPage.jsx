import { Link, useParams } from 'react-router';
import { Badge } from '../components/Badge.jsx';
import { CheckForm } from '../components/CheckForm.jsx';
import { DeleteButton } from '../components/DeleteButton.jsx';
import { ImpactList } from '../components/ImpactList.jsx';
import { PageState } from '../components/PageState.jsx';
import { RepairSection } from '../components/RepairSection.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatDay, formatTime } from '../utils/dates.js';

function Impact({ id }) {
  const { data, error, reload } = useApi(`/assumptions/${id}/impact`);
  if (!data) return <PageState error={error} reload={reload} />;
  if (!data.length) return <p className="empty">No active decision rests on this.</p>;
  return <div className="panel"><ImpactList impact={data} /></div>;
}

function History({ checks }) {
  if (!checks.length) return <p className="empty">Not checked yet.</p>;
  return (
    <ul className="rows">
      {checks.toReversed().map(({ result, note, by, at }) => (
        <li key={at}>
          <span>{note}</span>
          <span className="meta">{by} · {formatTime(at)}</span>
          <Badge state={result === 'held' ? 'holding' : 'broken'} />
        </li>
      ))}
    </ul>
  );
}

export function AssumptionPage() {
  const { id } = useParams();
  const { data, error, reload, setData } = useApi(`/assumptions/${id}`);
  if (!data) return <PageState error={error} reload={reload} />;

  return (
    <>
      <div className="page-head">
        <h1>{data.statement}</h1>
        <Badge state={data.state} />
      </div>
      <dl className="facts panel">
        <div><dt>Warning sign</dt><dd>{data.signpost}</dd></div>
        <div><dt>Owner</dt><dd>{data.owner}</dd></div>
        <div><dt>Confidence</dt><dd className="capital">{data.confidence}</dd></div>
        <div><dt>Check again by</dt><dd>{formatDay(data.reviewBy)}</dd></div>
      </dl>
      <div className="columns">
        <section>
          <h2>{data.state === 'broken' ? 'Decisions at risk' : 'If this breaks'}</h2>
          <Impact id={id} />
        </section>
        <section>
          <h2>Record a check</h2>
          <div className="panel">
            <CheckForm assumptionId={id} onSaved={setData} />
          </div>
        </section>
      </div>
      <RepairSection assumption={data} onChange={setData} />
      <section>
        <h2>History</h2>
        <History checks={data.checks} />
      </section>
      <div className="actions">
        <Link className="button" to="edit">Edit</Link>
        <DeleteButton path={`/assumptions/${id}`} listPath="/assumptions" />
      </div>
    </>
  );
}
