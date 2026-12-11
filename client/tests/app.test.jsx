import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../src/App.jsx';

// Only the network is replaced: routes maps "METHOD /path" to [status, body].
let routes;
let sent;

beforeEach(() => {
  routes = {};
  sent = [];
  vi.stubGlobal('fetch', async (url, { method, body }) => {
    const key = `${method} ${url}`;
    sent.push({ key, body: body && JSON.parse(body) });
    if (!routes[key]) throw new TypeError(`No answer for ${key}`);
    const [status, data] = routes[key];
    return new Response(JSON.stringify(data), { status });
  });
});
afterEach(cleanup);

const open = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

const traffic = {
  _id: 'a1',
  statement: 'Traffic stays low',
  signpost: 'Weekly peak',
  owner: 'Asha',
  confidence: 'medium',
  reviewBy: '2027-01-01',
  state: 'holding',
  load: 0,
  checks: [],
};

test('the overview shows how a broken assumption reaches indirect decisions', async () => {
  const server = { _id: 'd1', title: 'One server' };
  const sessions = { _id: 'd2', title: 'Sessions in memory' };
  routes['GET /api/overview'] = [200, {
    assumptions: { holding: 0, overdue: 0, broken: 1 },
    decisions: { sound: 0, unverified: 0, 'at-risk': 2 },
    broken: [{
      ...traffic,
      impact: [
        { decision: { ...server, owner: 'Rahul' }, path: [server] },
        { decision: { ...sessions, owner: 'Asha' }, path: [server, sessions] },
      ],
    }],
    dueSoon: [],
    mostLoad: [],
  }];
  open('/');

  expect(await screen.findByText('2 decisions at risk:')).toBeTruthy();
  expect(screen.getByText(/Rests on it directly/)).toBeTruthy();
  expect(screen.getByText(/Through “One server”/)).toBeTruthy();
});

test('a decision explains the broken and overdue assumptions reaching it', async () => {
  routes['GET /api/decisions/d3'] = [200, {
    _id: 'd3',
    title: 'Final decision',
    choice: 'Keep both paths',
    owner: 'Asha',
    status: 'active',
    health: 'at-risk',
    assumptions: [],
    attention: [
      {
        assumption: { _id: 'a1', statement: 'Traffic stays low', owner: 'Asha', state: 'broken' },
        path: [{ _id: 'd1', title: 'Broken basis' }, { _id: 'd3', title: 'Final decision' }],
      },
      {
        assumption: { _id: 'a2', statement: 'Cache stays warm', owner: 'Ravi', state: 'overdue' },
        path: [{ _id: 'd2', title: 'Overdue basis' }, { _id: 'd3', title: 'Final decision' }],
      },
    ],
    dependsOn: [],
    dependents: [],
  }];
  open('/decisions/d3');

  expect(await screen.findByRole('heading', { name: 'Why it needs attention' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Traffic stays low' }).getAttribute('href'))
    .toBe('/assumptions/a1');
  expect(screen.getByRole('link', { name: 'Cache stays warm' }).getAttribute('href'))
    .toBe('/assumptions/a2');
  expect(screen.getByText('Decision path: Broken basis > Final decision')).toBeTruthy();
  expect(screen.getByText('Decision path: Overdue basis > Final decision')).toBeTruthy();
});

test('a replaced decision does not ask for attention', async () => {
  routes['GET /api/decisions/d4'] = [200, {
    _id: 'd4',
    title: 'Old decision',
    choice: 'Use one server',
    owner: 'Asha',
    status: 'superseded',
    health: null,
    assumptions: [{ _id: 'a1', statement: 'Traffic stays low', owner: 'Asha', state: 'broken' }],
    attention: [],
    dependsOn: [],
    dependents: [],
  }];
  open('/decisions/d4');

  expect(await screen.findByRole('heading', { name: 'Old decision' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Why it needs attention' })).toBeNull();
});

test('a failed load can be tried again', async () => {
  open('/assumptions');
  const retry = await screen.findByRole('button', { name: 'Try again' });
  expect(screen.getByRole('alert').textContent).toContain('Could not reach the server');

  routes['GET /api/assumptions'] = [200, [traffic]];
  await userEvent.click(retry);
  expect(await screen.findByRole('link', { name: 'Traffic stays low' })).toBeTruthy();
});

test('an incomplete form is not sent, and the first mistake gets focus', async () => {
  open('/assumptions/new');
  await userEvent.click(screen.getByRole('button', { name: 'Save assumption' }));

  const statement = screen.getByLabelText('What are you taking for granted?');
  expect(document.activeElement).toBe(statement);
  expect(statement.getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByText('Statement is required')).toBeTruthy();
  expect(sent).toEqual([]);
});

test('a loop the server rejects is shown, and the input is kept', async () => {
  const other = { _id: 'd2', title: 'Sessions in memory', health: 'sound', status: 'active' };
  const saved = {
    _id: 'd1', title: 'One server', choice: 'Simple', owner: 'Rahul', status: 'active',
    assumptions: [traffic], dependsOn: [], dependents: [],
  };
  routes['GET /api/assumptions'] = [200, [traffic]];
  routes['GET /api/decisions'] = [200, [saved, other]];
  routes['GET /api/decisions/d1'] = [200, saved];
  routes['PUT /api/decisions/d1'] = [409, {
    error: { code: 'DEPENDENCY_LOOP', message: 'These decisions would depend on each other' },
  }];
  open('/decisions/d1/edit');

  const choice = await screen.findByRole('checkbox', { name: /Sessions in memory/ });
  await userEvent.click(choice);
  await userEvent.click(screen.getByRole('button', { name: 'Save decision' }));

  expect((await screen.findByRole('alert')).textContent).toContain('depend on each other');
  expect(sent.at(-1).body).toMatchObject({ assumptions: ['a1'], dependsOn: ['d2'] });
  expect(choice.checked).toBe(true);
});

test('recording a break updates the state and history', async () => {
  routes['GET /api/assumptions/a1'] = [200, traffic];
  routes['GET /api/assumptions/a1/impact'] = [200, []];
  const check = { result: 'broke', note: 'Peak hit 85', by: 'Asha' };
  routes['POST /api/assumptions/a1/checks'] = [201, {
    ...traffic, state: 'broken', checks: [{ ...check, at: '2026-12-10T10:00:00Z' }],
  }];
  open('/assumptions/a1');

  await userEvent.click(await screen.findByLabelText('It broke'));
  await userEvent.type(screen.getByLabelText('What did you see?'), check.note);
  await userEvent.type(screen.getByLabelText('Your name'), check.by);
  await userEvent.click(screen.getByRole('button', { name: 'Record check' }));

  expect(await screen.findByRole('heading', { name: 'Decisions at risk' })).toBeTruthy();
  expect(screen.getByText('Peak hit 85', { selector: 'li span' })).toBeTruthy();
  expect(sent.at(-1).body).toEqual(check);
});

test('deleting asks first and explains a refusal', async () => {
  routes['GET /api/assumptions/a1'] = [200, traffic];
  routes['GET /api/assumptions/a1/impact'] = [200, []];
  routes['DELETE /api/assumptions/a1'] = [409, {
    error: { code: 'IN_USE', message: 'One decision still rests on this' },
  }];
  open('/assumptions/a1');

  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
  expect(sent.some(({ key }) => key.startsWith('DELETE'))).toBe(false);
  await userEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));
  expect(await screen.findByText('One decision still rests on this')).toBeTruthy();
});

test('an unknown address shows a way back', () => {
  open('/nowhere');
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy();
});
