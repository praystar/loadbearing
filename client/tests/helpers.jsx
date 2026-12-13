import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, vi } from 'vitest';
import { App } from '../src/App.jsx';

export const account = {
  _id: 'u1',
  name: 'Asha',
  email: 'asha@example.com',
  team: { _id: 't1', name: 'Orders', isOwner: true },
};
export const team = {
  _id: 't1',
  name: 'Orders',
  isOwner: true,
  inviteCode: 'code1',
  members: [
    { _id: 'u1', name: 'Asha', email: 'asha@example.com', isOwner: true },
    { _id: 'u2', name: 'Rahul', email: 'rahul@example.com', isOwner: false },
  ],
};
export const signedOut = [401, { error: { code: 'NOT_SIGNED_IN', message: 'Log in to continue.' } }];

// Only the network is replaced: routes maps "METHOD /path" to [status, body].
export const routes = {};
export const sent = [];

beforeEach(() => {
  for (const key of Object.keys(routes)) delete routes[key];
  sent.length = 0;
  // Most pages are only for someone in a team, so that is the starting point.
  routes['GET /api/account'] = [200, account];
  routes['GET /api/team'] = [200, team];
  routes['GET /api/team/invitations'] = [200, []];
  vi.stubGlobal('fetch', async (url, { method, body }) => {
    const key = `${method} ${url}`;
    sent.push({ key, body: body && JSON.parse(body) });
    if (!routes[key]) throw new TypeError(`No answer for ${key}`);
    const [status, data] = routes[key];
    return new Response(status === 204 ? null : JSON.stringify(data), { status });
  });
});
afterEach(cleanup);

export const open = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
