import { NavLink, Route, Routes } from 'react-router';
import { InTeam, SignedIn } from './components/Gates.jsx';
import { PageState } from './components/PageState.jsx';
import { AccountProvider, useAccount } from './hooks/useAccount.jsx';
import { AssumptionForm } from './pages/AssumptionForm.jsx';
import { AssumptionPage } from './pages/AssumptionPage.jsx';
import { Assumptions } from './pages/Assumptions.jsx';
import { DecisionForm } from './pages/DecisionForm.jsx';
import { DecisionPage } from './pages/DecisionPage.jsx';
import { Decisions } from './pages/Decisions.jsx';
import { Join } from './pages/Join.jsx';
import { LogIn } from './pages/LogIn.jsx';
import { NotFound } from './pages/NotFound.jsx';
import { Overview } from './pages/Overview.jsx';
import { Profile } from './pages/Profile.jsx';
import { SignUp } from './pages/SignUp.jsx';
import { TeamPage } from './pages/TeamPage.jsx';
import { Workflows } from './pages/Workflows.jsx';

function Header() {
  const { account } = useAccount();
  return (
    <header className="site-header">
      <NavLink to="/" className="brand">
        <img src="/icon.svg" alt="" width="26" height="26" />
        Loadbearing
      </NavLink>
      {account?.team ? (
        <nav aria-label="Main">
          <NavLink to="/" end>Overview</NavLink>
          <NavLink to="/assumptions">Assumptions</NavLink>
          <NavLink to="/decisions">Decisions</NavLink>
          <NavLink to="/workflows">Workflows</NavLink>
          <NavLink to="/team">Team</NavLink>
        </nav>
      ) : null}
      {account ? (
        <nav aria-label="Account" className="account-nav">
          <NavLink to="/profile"><span>{account.name}</span></NavLink>
        </nav>
      ) : null}
    </header>
  );
}

function Pages() {
  return (
    <Routes>
      <Route path="login" element={<LogIn />} />
      <Route path="signup" element={<SignUp />} />
      <Route path="join/:code" element={<Join />} />
      <Route element={<SignedIn />}>
        <Route path="profile" element={<Profile />} />
        <Route element={<InTeam />}>
          <Route index element={<Overview />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="workflows" element={<Workflows />} />
          <Route path="assumptions">
            <Route index element={<Assumptions />} />
            <Route path="new" element={<AssumptionForm />} />
            <Route path=":id" element={<AssumptionPage />} />
            <Route path=":id/edit" element={<AssumptionForm />} />
          </Route>
          <Route path="decisions">
            <Route index element={<Decisions />} />
            <Route path="new" element={<DecisionForm />} />
            <Route path=":id" element={<DecisionPage />} />
            <Route path=":id/edit" element={<DecisionForm />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function Main() {
  const { known, error, reload } = useAccount();
  return (
    <main id="main" tabIndex="-1">
      {known ? <Pages /> : <PageState error={error} reload={reload} />}
    </main>
  );
}

export function App() {
  return (
    <AccountProvider>
      <a className="skip-link" href="#main">Skip to content</a>
      <Header />
      <Main />
    </AccountProvider>
  );
}
