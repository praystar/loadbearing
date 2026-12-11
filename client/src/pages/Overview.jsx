import { Link } from 'react-router';
import { Badge } from '../components/Badge.jsx';
import { ImpactList } from '../components/ImpactList.jsx';
import { PageState } from '../components/PageState.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatDay } from '../utils/dates.js';

const decisionCount = (number) => `${number} decision${number === 1 ? '' : 's'}`;

function Counts({ title, link, counts }) {
  return (
    <section>
      <h2>{title}</h2>
      <ul className="counts panel">
        {Object.entries(counts).map(([state, number]) => (
          <li key={state}>
            <Link to={link + state}>
              <strong>{number}</strong>
              <Badge state={state} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BrokenAssumption({ assumption }) {
  const { _id, statement, owner, impact } = assumption;
  return (
    <section className="broken-card">
      <div className="broken-beam">
        <p>Broken assumption · {owner}</p>
        <h2><Link to={`/assumptions/${_id}`}>{statement}</Link></h2>
      </div>
      <div className="broken-load">
        {impact.length ? (
          <>
            <p>{decisionCount(impact.length)} at risk:</p>
            <ImpactList impact={impact} />
          </>
        ) : (
          <p>No active decision rests on it.</p>
        )}
      </div>
    </section>
  );
}

function DueSoon({ assumptions }) {
  if (!assumptions.length) return <p className="empty">Nothing is due in the next two weeks.</p>;
  return (
    <ul className="rows">
      {assumptions.map(({ _id, statement, state, reviewBy, owner }) => (
        <li key={_id}>
          <Link to={`/assumptions/${_id}`}>{statement}</Link>
          <span className="meta">
            {state === 'overdue' ? 'Was due' : 'Due'} {formatDay(reviewBy)} · {owner}
          </span>
          {state === 'overdue' ? <Badge state={state} /> : null}
        </li>
      ))}
    </ul>
  );
}

function MostLoad({ assumptions }) {
  if (!assumptions.length) {
    return (
      <p className="empty">
        No decisions yet. <Link to="/decisions/new">Add a decision</Link>
      </p>
    );
  }
  // The list is sorted by load, so the first one sets the full width of the bars.
  const heaviest = assumptions[0].load;
  return (
    <ul className="rows">
      {assumptions.map(({ _id, statement, load }) => (
        <li key={_id}>
          <Link to={`/assumptions/${_id}`}>{statement}</Link>
          <span className="meta">Holds up {decisionCount(load)}</span>
          <span className="load" style={{ '--share': load / heaviest }} aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}

function FirstVisit() {
  return (
    <div className="page-state">
      <h1>What are your decisions resting on?</h1>
      <p>
        Write down something you are taking for granted, then link the decisions that need it to be
        true. If it breaks, you will see everything it was holding up.
      </p>
      <Link className="button primary" to="/assumptions/new">Add the first assumption</Link>
    </div>
  );
}

export function Overview() {
  const { data, error, reload } = useApi('/overview');
  if (!data) return <PageState error={error} reload={reload} />;
  if (Object.values(data.assumptions).every((number) => number === 0)) return <FirstVisit />;

  return (
    <>
      <div className="page-head">
        <h1>Overview</h1>
        <Link className="button primary" to="/decisions/new">Add decision</Link>
      </div>
      {data.broken.map((assumption) => (
        <BrokenAssumption key={assumption._id} assumption={assumption} />
      ))}
      <div className="columns">
        <Counts title="Assumptions" link="/assumptions?state=" counts={data.assumptions} />
        <Counts title="Decisions" link="/decisions?health=" counts={data.decisions} />
      </div>
      <div className="columns">
        <section>
          <h2>Review next</h2>
          <DueSoon assumptions={data.dueSoon} />
        </section>
        <section>
          <h2>Carrying the most</h2>
          <MostLoad assumptions={data.mostLoad} />
        </section>
      </div>
    </>
  );
}
