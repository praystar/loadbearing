import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { account, open, routes, sent, team } from './helpers.jsx';

const press = (name) => userEvent.click(screen.getByRole('button', { name }));
const lastChange = () => sent.findLast(({ key }) => !key.startsWith('GET'));
const priya = {
  _id: 'i1',
  email: 'priya@gmail.com',
  createdAt: '2026-12-12T10:00:00.000Z',
  expiresAt: '2026-12-19T10:00:00.000Z',
};
const pendingList = () => within(screen.getByRole('list', { name: 'Pending invitations' }));

async function sendTo(email) {
  await screen.findByRole('heading', { name: 'Invite by email' });
  await userEvent.type(screen.getByLabelText('Email address'), email);
  await press('Send invitation');
}

test('lets the owner send an invitation and shows it as pending', async () => {
  routes['POST /api/team/invitations'] = [201, {
    invitation: priya, emailed: true, link: 'http://localhost:5173/join/abc',
  }];
  open('/team');
  await sendTo('priya@gmail.com');

  expect(await screen.findByText('Invitation emailed to priya@gmail.com.')).toBeTruthy();
  expect(lastChange()).toEqual({ key: 'POST /api/team/invitations', body: { email: 'priya@gmail.com' } });
  expect(pendingList().getByText('priya@gmail.com')).toBeTruthy();
  expect(screen.getByLabelText('Email address').value).toBe('');
});

test('shows the link when email is not set up', async () => {
  routes['POST /api/team/invitations'] = [201, {
    invitation: priya, emailed: false, link: 'http://localhost:5173/join/abc',
  }];
  open('/team');
  await sendTo('priya@gmail.com');

  expect(await screen.findByText('Email is not set up, so send this link yourself:')).toBeTruthy();
  expect(screen.getByLabelText('Invitation link for priya@gmail.com').value).toBe('http://localhost:5173/join/abc');
});

test('cancels a pending invitation', async () => {
  routes['GET /api/team/invitations'] = [200, [priya]];
  routes['DELETE /api/team/invitations/i1'] = [204];
  open('/team');

  await screen.findByText('priya@gmail.com');
  await press('Cancel invitation to priya@gmail.com');
  await press('Stop this invitation');
  await expect.poll(() => screen.queryByText('priya@gmail.com')).toBeNull();
  expect(lastChange().key).toBe('DELETE /api/team/invitations/i1');
});

test('checks the address before sending', async () => {
  open('/team');
  await sendTo('priya');
  expect(screen.getByText('Enter an email address, like name@example.com')).toBeTruthy();
  expect(lastChange()).toBeUndefined();
});

test('shows the server message when sending fails', async () => {
  routes['POST /api/team/invitations'] = [409, {
    error: { code: 'ALREADY_MEMBER', message: 'rahul@example.com is already in this team.' },
  }];
  open('/team');
  await sendTo('rahul@example.com');
  expect((await screen.findByRole('alert')).textContent).toBe('rahul@example.com is already in this team.');
});

test('hides inviting from members', async () => {
  const rahul = { ...account, _id: 'u2', name: 'Rahul', team: { ...account.team, isOwner: false } };
  const { inviteCode, ...seenByMember } = team;
  routes['GET /api/account'] = [200, rahul];
  routes['GET /api/team'] = [200, { ...seenByMember, isOwner: false }];
  open('/team');

  await screen.findByRole('heading', { name: 'Orders' });
  expect(screen.queryByRole('heading', { name: /Invite/ })).toBeNull();
  expect(screen.queryByLabelText('Invite link')).toBeNull();
  expect(sent.some(({ key }) => key === 'GET /api/team/invitations')).toBe(false);
});

test('tells the invited person which address the invitation is for', async () => {
  routes['GET /api/account'] = [200, { ...account, team: null }];
  routes['GET /api/invites/abc'] = [200, { team: 'Orders', email: 'p…@gmail.com' }];
  open('/join/abc');
  expect(await screen.findByText('This invitation is for p…@gmail.com.')).toBeTruthy();
});

test('explains an invitation that has ended', async () => {
  routes['GET /api/invites/old'] = [404, { error: { code: 'NOT_FOUND', message: 'Invite not found' } }];
  open('/join/old');
  expect(await screen.findByRole('heading', { name: 'This invite no longer works' })).toBeTruthy();
  expect(screen.getByText(/used, cancelled or replaced, or it expired/)).toBeTruthy();
});

test('drops an invitation from the pending list when that person joins', async () => {
  const streams = [];
  vi.stubGlobal('EventSource', class {
    constructor() { this.listeners = {}; streams.push(this); }
    addEventListener(name, listener) { this.listeners[name] = listener; }
    close() {}
  });
  routes['GET /api/team/invitations'] = [200, [priya]];
  open('/team');
  await screen.findByText('priya@gmail.com');

  routes['GET /api/team/invitations'] = [200, []];
  const joined = { _id: 'u9', name: 'Priya', email: 'priya@gmail.com', isOwner: false };
  routes['GET /api/team'] = [200, { ...team, members: [...team.members, joined] }];
  act(() => streams[0].listeners['member-joined']({ data: JSON.stringify({ name: 'Priya' }) }));

  await expect.poll(() => screen.queryByRole('list', { name: 'Pending invitations' })).toBeNull();
  vi.unstubAllGlobals();
});
