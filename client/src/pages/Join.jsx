import { startTransition, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { request } from '../api.js';
import { PageState } from '../components/PageState.jsx';
import { useAccount } from '../hooks/useAccount.jsx';
import { useApi } from '../hooks/useApi.js';

/** Where an invite link leads. It works signed out too, so people can see what they are joining. */
export function Join() {
  const { code } = useParams();
  const { data: invite, error, reload } = useApi(`/invites/${encodeURIComponent(code)}`);

  if (error?.status === 404) {
    return (
      <div className="page-state">
        <h1>This invite no longer works</h1>
        <p>It may have been used, cancelled or replaced, or it expired. Ask the team owner for a new one.</p>
      </div>
    );
  }
  if (!invite) return <PageState error={error} reload={reload} />;
  return <Invite team={invite.team} email={invite.email} code={code} />;
}

function Invite({ team, email, code }) {
  const { account, setAccount } = useAccount();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  const join = async () => {
    setJoining(true);
    setError('');
    try {
      const joined = await request('/team/join', { method: 'POST', body: { code } });
      // Together, so this page is not shown again as someone who is already in a team.
      startTransition(() => {
        setAccount({ ...account, team: joined });
        navigate('/team', { replace: true });
      });
    } catch (failure) {
      setError(failure.message);
      setJoining(false);
    }
  };

  if (account?.team) {
    return (
      <div className="page-state">
        <h1>You are already in {account.team.name}</h1>
        <p>This link is for {team}. A person can be in one team at a time.</p>
        <Link className="button" to="/team">Go to your team</Link>
      </div>
    );
  }
  return (
    <div className="page-state">
      <h1>Join {team}</h1>
      {email ? <p>This invitation is for {email}.</p> : null}
      {account ? (
        <>
          <p>You will see the team’s assumptions and decisions, and can add your own.</p>
          <button type="button" className="primary" disabled={joining} onClick={join}>Join {team}</button>
        </>
      ) : (
        <>
          <p>You need an account first. You will come back here afterwards.</p>
          <div className="actions">
            <Link className="button primary" to="/signup" state={{ from: pathname }}>Create an account</Link>
            <Link className="button" to="/login" state={{ from: pathname }}>Log in</Link>
          </div>
        </>
      )}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </div>
  );
}
