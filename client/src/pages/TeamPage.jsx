import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { request } from '../api.js';
import { ConfirmButton } from '../components/ConfirmButton.jsx';
import { PageState } from '../components/PageState.jsx';
import { useAccount } from '../hooks/useAccount.jsx';
import { useApi } from '../hooks/useApi.js';

function InviteLink({ team, onReplaced }) {
  const id = useId();
  const input = useRef(null);
  const [message, setMessage] = useState('');
  const link = `${window.location.origin}/join/${team.inviteCode}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setMessage('Link copied.');
    } catch {
      // Browsers can refuse, for example on a plain http address.
      input.current.select();
      setMessage('Press Ctrl+C or ⌘C to copy the selected link.');
    }
  };
  const replace = async () => {
    onReplaced(await request('/team/invite', { method: 'POST' }));
    setMessage('The old link no longer works.');
  };

  return (
    <section>
      <h2>Invite people</h2>
      <div className="panel invite">
        <div className="field">
          <label htmlFor={id}>Invite link</label>
          <p className="hint">Anyone with this link can join the team.</p>
          <input id={id} ref={input} readOnly value={link} onFocus={(event) => event.target.select()} />
        </div>
        <div className="actions">
          <button type="button" className="primary" onClick={copy}>Copy link</button>
          {team.isOwner ? (
            <ConfirmButton label="Replace link" confirm="Stop the old link" action={replace} />
          ) : null}
        </div>
        <p className="hint" role="status">{message}</p>
      </div>
    </section>
  );
}

/** Calls `onChange(message)` when someone joins or leaves the team, while the page is open. */
function useTeamEvents(onChange) {
  useEffect(() => {
    if (typeof EventSource === 'undefined') return undefined;
    const events = new EventSource('/api/team/events');
    const listen = (name, says) =>
      events.addEventListener(name, (event) => onChange(says(JSON.parse(event.data).name)));
    listen('member-joined', (name) => `${name} joined the team.`);
    listen('member-left', (name) => `${name} left the team.`);
    return () => events.close();
  }, [onChange]);
}

export function TeamPage() {
  const { account, setAccount } = useAccount();
  const { data: team, error, reload, setData } = useApi('/team');
  const [news, setNews] = useState('');
  const changed = useCallback((message) => {
    setNews(message);
    reload();
  }, [reload]);
  useTeamEvents(changed);
  if (!team) return <PageState error={error} reload={reload} />;

  const remove = (id) => request(`/team/members/${id}`, { method: 'DELETE' });
  const leave = async () => {
    await remove(account._id);
    setAccount({ ...account, team: null });
  };

  return (
    <>
      <div className="page-head"><h1>{team.name}</h1></div>
      <p className="hint" role="status">{news}</p>
      <div className="columns">
        <section>
          <h2>Members</h2>
          <ul className="rows members">
            {team.members.map(({ _id, name, email, isOwner }) => (
              <li key={_id}>
                <span>{name}</span>
                <span className="meta">{email}{isOwner ? ' · Team owner' : ''}</span>
                {team.isOwner && _id !== account._id ? (
                  <div className="actions">
                    <ConfirmButton
                      label="Remove"
                      name={`Remove ${name}`}
                      confirm="Remove from team"
                      action={async () => {
                        await remove(_id);
                        // Removing someone also replaces the invite link, so load both again.
                        reload();
                      }}
                    />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
        <InviteLink team={team} onReplaced={setData} />
      </div>
      {team.isOwner ? null : (
        <section>
          <h2>Leave the team</h2>
          <p>What you own stays with the team, under your name, until someone takes it over.</p>
          <div className="actions">
            <ConfirmButton label="Leave team" confirm={`Leave ${team.name}`} action={leave} />
          </div>
        </section>
      )}
    </>
  );
}
