import { NavLink, Route, Routes } from 'react-router';
import { AssumptionForm } from './pages/AssumptionForm.jsx';
import { AssumptionPage } from './pages/AssumptionPage.jsx';
import { Assumptions } from './pages/Assumptions.jsx';
import { DecisionForm } from './pages/DecisionForm.jsx';
import { DecisionPage } from './pages/DecisionPage.jsx';
import { Decisions } from './pages/Decisions.jsx';
import { NotFound } from './pages/NotFound.jsx';
import { Overview } from './pages/Overview.jsx';

export function App() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <NavLink to="/" className="brand">
          <img src="/icon.svg" alt="" width="26" height="26" />
          Loadbearing
        </NavLink>
        <nav aria-label="Main">
          <NavLink to="/" end>Overview</NavLink>
          <NavLink to="/assumptions">Assumptions</NavLink>
          <NavLink to="/decisions">Decisions</NavLink>
        </nav>
      </header>
      <main id="main" tabIndex="-1">
        <Routes>
          <Route index element={<Overview />} />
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
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}
