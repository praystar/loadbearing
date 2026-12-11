import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test } from 'vitest';
import { account, open, routes, sent, signedOut, team } from './helpers.jsx';

const alone = { ...account, team: null };
const type = (label, text) => userEvent.type(screen.getByLabelText(label), text);
const press = (name) => userEvent.click(screen.getByRole('button', { name }));
const lastChange = () => sent.findLast(({ key }) => !key.startsWith('GET'));

beforeEach(() => {
  routes['GET /api/assumptions'] = [200, []];
});

test('someone signed out logs in and gets the page they asked for', async () => {
  routes['GET /api/account'] = signedOut;
  routes['POST /api/session'] = [200, account];
  open('/assumptions');

  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeTruthy();
  expect(sent.some(({ key }) => key === 'GET /api/assumptions')).toBe(false);
  await type('Email', 'asha@example.com');
  await type('Password', 'test password');
  await press('Log in');

  expect(await screen.findByRole('heading', { name: 'Assumptions' })).toBeTruthy();
  expect(lastChange().body).toEqual({ email: 'asha@example.com', password: 'test password' });
});

test('a wrong password is explained and the email is kept', async () => {
  routes['GET /api/account'] = signedOut;
  routes['POST /api/session'] = [401, {
    error: { code: 'WRONG_LOGIN', message: 'That email and password do not match.' },
  }];
  open('/login');

  await screen.findByRole('heading', { name: 'Log in' });
  await type('Email', 'asha@example.com');
  await type('Password', 'wrong');
  await press('Log in');

  expect((await screen.findByRole('alert')).textContent).toContain('do not match');
  expect(screen.getByLabelText('Email').value).toBe('asha@example.com');
});

test('a password can be shown to check it, and hidden again', async () => {
  routes['GET /api/account'] = signedOut;
  open('/login');

  await screen.findByRole('heading', { name: 'Log in' });
  await type('Password', 'test password');
  const password = screen.getByLabelText('Password');
  expect(password.type).toBe('password');
  await press('Show password');
  expect(password.type).toBe('text');
  expect(password.value).toBe('test password');
  expect(sent.some(({ key }) => key === 'POST /api/session')).toBe(false);
  await press('Hide password');
  expect(password.type).toBe('password');
});

test('a new person signs up and then starts a team', async () => {
  routes['GET /api/account'] = signedOut;
  routes['POST /api/account'] = [201, alone];
  routes['POST /api/team'] = [201, team];
  open('/assumptions');

  await userEvent.click(await screen.findByRole('link', { name: 'Create an account' }));
  await type('Your name', 'Asha');
  await type('Email', 'asha@example.com');
  await type('Password', 'test password');
  await press('Create account');

  expect(await screen.findByRole('heading', { name: 'Start a team' })).toBeTruthy();
  expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
  await type('Team name', 'Orders');
  await press('Start team');
  expect(await screen.findByRole('heading', { name: 'Assumptions' })).toBeTruthy();
});

test('an invited person sees the team, signs up and joins', async () => {
  routes['GET /api/account'] = signedOut;
  routes['GET /api/invites/code1'] = [200, { team: 'Orders' }];
  routes['POST /api/account'] = [201, alone];
  routes['POST /api/team/join'] = [200, { ...team, isOwner: false }];
  open('/join/code1');

  expect(await screen.findByRole('heading', { name: 'Join Orders' })).toBeTruthy();
  await userEvent.click(screen.getByRole('link', { name: 'Create an account' }));
  await type('Your name', 'Asha');
  await type('Email', 'asha@example.com');
  await type('Password', 'test password');
  await press('Create account');
  await userEvent.click(await screen.findByRole('button', { name: 'Join Orders' }));

  expect(await screen.findByRole('heading', { name: 'Orders' })).toBeTruthy();
  expect(lastChange()).toEqual({ key: 'POST /api/team/join', body: { code: 'code1' } });
});

test('an old invite link is explained', async () => {
  routes['GET /api/invites/old'] = [404, { error: { code: 'NOT_FOUND', message: 'Invite not found' } }];
  open('/join/old');
  expect(await screen.findByText(/no longer works/)).toBeTruthy();
});

test('the owner sees the invite link and removes a member after confirming', async () => {
  routes['DELETE /api/team/members/u2'] = [204];
  open('/team');

  expect((await screen.findByLabelText('Invite link')).value).toMatch(/\/join\/code1$/);
  const row = within(screen.getByText('Rahul').closest('li'));
  await userEvent.click(row.getByRole('button', { name: 'Remove Rahul' }));
  expect(lastChange()).toBeUndefined();

  routes['GET /api/team'] = [200, { ...team, members: team.members.slice(0, 1) }];
  await userEvent.click(row.getByRole('button', { name: 'Remove from team' }));
  await expect.poll(() => screen.queryByText('Rahul')).toBeNull();
  expect(lastChange().key).toBe('DELETE /api/team/members/u2');
});

test('a member can leave but not remove anyone', async () => {
  const rahul = { ...account, _id: 'u2', name: 'Rahul', team: { ...account.team, isOwner: false } };
  routes['GET /api/account'] = [200, rahul];
  routes['GET /api/team'] = [200, { ...team, isOwner: false }];
  routes['DELETE /api/team/members/u2'] = [204];
  open('/team');

  await screen.findByRole('heading', { name: 'Orders' });
  expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
  await press('Leave team');
  await press('Leave Orders');
  expect(await screen.findByRole('heading', { name: 'Start a team' })).toBeTruthy();
});

test('a new name is shown at once', async () => {
  routes['PATCH /api/account'] = [200, { ...account, name: 'Asha Rao' }];
  open('/profile');

  await screen.findByRole('heading', { name: 'Your profile' });
  await type('Your name', ' Rao');
  await press('Save name');
  expect(await screen.findByRole('link', { name: 'Asha Rao' })).toBeTruthy();
});

test('a wrong current password is shown next to its field', async () => {
  routes['PUT /api/account/password'] = [400, {
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Some fields are invalid',
      details: [{ field: 'currentPassword', message: 'This is not your current password' }],
    },
  }];
  open('/profile');

  await screen.findByRole('heading', { name: 'Your profile' });
  await type('Current password', 'wrong');
  await type('New password', 'another password');
  await press('Change password');
  const current = screen.getByLabelText('Current password');
  await expect.poll(() => current.getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(current);
});

test('logging out returns to the log in page, and the next log in to the overview', async () => {
  routes['DELETE /api/session'] = [204];
  routes['POST /api/session'] = [200, alone];
  open('/profile');

  await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));
  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeTruthy();
  await type('Email', 'asha@example.com');
  await type('Password', 'test password');
  await press('Log in');
  expect(await screen.findByRole('heading', { name: 'Start a team' })).toBeTruthy();
});

test('a session that ends while the site is open asks for a new log in', async () => {
  open('/assumptions');
  await screen.findByRole('heading', { name: 'Assumptions' });

  routes['GET /api/account'] = signedOut;
  routes['GET /api/decisions'] = signedOut;
  await userEvent.click(screen.getByRole('link', { name: 'Decisions' }));
  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeTruthy();
});
