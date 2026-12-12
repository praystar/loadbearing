import { useId, useState } from 'react';
import { Link } from 'react-router';
import { request } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import { formatTime } from '../utils/dates.js';

const REASONS = { assumption: 'owns the assumption', decision: 'owns a decision at risk' };

/** Chooses which of your workflows runs when this assumption breaks. */
function LinkWorkflow({ assumption, onSaved }) {
  const id = useId();
  const { data: workflows } = useApi('/workflows');
  const [choice, setChoice] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  const save = async (workflowId) => {
    setWorking(true);
    setError('');
    try {
      onSaved(await request(`/assumptions/${assumption._id}/workflow`, { method: 'PUT', body: { workflowId } }));
      setChoice('');
    } catch (failure) {
      setError(failure.message);
    }
    setWorking(false);
  };

  // Only someone's own workflows can be linked, so nobody signs up someone else for the work.
  const mine = workflows?.filter(({ isMine }) => isMine) ?? [];

  return (
    <div className="link-workflow">
      {assumption.workflow ? (
        <div className="actions">
          <span>Runs <strong>{assumption.workflow.name}</strong> when it breaks.</span>
          <button type="button" disabled={working} onClick={() => save(null)}>Unlink</button>
        </div>
      ) : mine.length ? (
        <div className="actions">
          <div className="field">
            <label htmlFor={id}>Your workflow</label>
            <select id={id} value={choice} onChange={(event) => setChoice(event.target.value)}>
              <option value="">Choose a workflow</option>
              {mine.map(({ _id, name }) => <option key={_id} value={_id}>{name}</option>)}
            </select>
          </div>
          <button type="button" className="primary" disabled={!choice || working} onClick={() => save(choice)}>
            Link workflow
          </button>
        </div>
      ) : workflows ? (
        <p className="empty">
          No workflow runs when this breaks. <Link to="/workflows">Write a workflow</Link> to link one.
        </p>
      ) : null}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </div>
  );
}

function Steps({ repair, onChange }) {
  const [error, setError] = useState('');
  const finished = repair.status === 'finished';

  const tick = async (index, done) => {
    setError('');
    try {
      onChange(await request(`/repairs/${repair._id}/steps/${index}`, { method: 'POST', body: { done } }));
    } catch (failure) {
      setError(failure.message);
    }
  };

  return (
    <>
      <ul className="steps">
        {repair.steps.map(({ text, doneBy, doneAt }, index) => (
          <li key={index}>
            <label>
              <input
                type="checkbox"
                checked={Boolean(doneAt)}
                disabled={finished}
                onChange={(event) => tick(index, event.target.checked)}
              />
              {text}
            </label>
            {doneAt ? <span className="meta">Done by {doneBy} · {formatTime(doneAt)}</span> : null}
          </li>
        ))}
      </ul>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </>
  );
}

function Emails({ repair, onChange }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  if (!repair.emails.length) return <p className="meta">Nobody could be emailed.</p>;

  const resend = async () => {
    setWorking(true);
    setError('');
    try {
      onChange(await request(`/repairs/${repair._id}/emails`, { method: 'POST' }));
    } catch (failure) {
      setError(failure.message);
    }
    setWorking(false);
  };

  return (
    <div className="emails">
      <ul>
        {repair.emails.map(({ name, reason, status, error: why }) => (
          <li key={`${name}-${reason}`} className={status === 'failed' ? 'form-error' : 'meta'}>
            {status === 'sent' ? `Emailed ${name}, who ${REASONS[reason]}.` : `Could not email ${name}: ${why}`}
          </li>
        ))}
      </ul>
      {repair.emails.some(({ status }) => status === 'failed') ? (
        <button type="button" disabled={working} onClick={resend}>{working ? 'Sending…' : 'Send again'}</button>
      ) : null}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </div>
  );
}

/** The workflow linked to an assumption, and the repair it started when the assumption broke. */
export function RepairSection({ assumption, onChange }) {
  const { repair } = assumption;
  const setRepair = (next) => onChange({ ...assumption, repair: next });
  const done = repair?.steps.filter(({ doneAt }) => doneAt).length ?? 0;

  return (
    <section>
      <h2>Repair checklist</h2>
      <div className="panel repair">
        <LinkWorkflow assumption={assumption} onSaved={onChange} />
        {repair ? (
          <>
            <div className="repair-head">
              <h3>{repair.workflow}</h3>
              <span className="meta">
                Started by {repair.startedBy} · {formatTime(repair.createdAt)}
              </span>
              <span className="meta" role="status">{done} of {repair.steps.length} steps done</span>
            </div>
            <Steps repair={repair} onChange={setRepair} />
            {repair.status === 'finished' ? (
              <p className="notice">
                Repair finished {formatTime(repair.finishedAt)}. Check that the assumption holds again,
                then record it.
              </p>
            ) : null}
            <Emails repair={repair} onChange={setRepair} />
          </>
        ) : null}
      </div>
    </section>
  );
}
