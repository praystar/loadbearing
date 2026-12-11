import { Navigate, Outlet, useLocation } from 'react-router';
import { useAccount } from '../hooks/useAccount.jsx';
import { StartTeam } from '../pages/StartTeam.jsx';

/** Sends people who are signed out to log in, and remembers where they were going. */
export function SignedIn() {
  const { account } = useAccount();
  const { pathname, search } = useLocation();
  if (!account) return <Navigate to="/login" state={{ from: pathname + search }} replace />;
  return <Outlet />;
}

/** Records belong to a team, so someone without one starts there. */
export function InTeam() {
  const { account } = useAccount();
  return account.team ? <Outlet /> : <StartTeam />;
}
