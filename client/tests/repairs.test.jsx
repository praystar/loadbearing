import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { open, routes, sent, team } from './helpers.jsx';

const traffic = {
  _id: 'a1',
  statement: 'Traffic stays low',
  signpost: 'Weekly peak',
  owner: 'Asha',
  ownerId: 'u1',
  confidence: 'medium',
  reviewBy: '2027-01-01',
  state: 'broken',
  load: 1,
  checks: [],
  workflow: null,
  repair: null,
};
const scaleUp = { _id: 'w1', name: 'Scale the API', steps: ['Raise the limit', 'Add a server'], owner: 'Asha', ownerId: 'u1', isMine: true };
const rahuls = { _id: 'w2', name: 'Rahul’s plan', steps: ['Ask Rahul'], owner: 'Rahul', ownerId: 'u2', isMine: false };
const repair = {
  _id: 'r1',
  status: 'open',
  workflow: 'Scale the API',
  startedBy: 'Asha',
  createdAt: '2026-12-10T10:00:00Z',
  finishedAt: null,
  steps: [
    { text: 'Raise the limit', doneBy: null, doneAt: null },
    { text: 'Add a server', doneBy: 'Rahul', doneAt: '2026-12-10T11:00:00Z' },
  ],
  emails: [
    { name: 'Asha', reason: 'assumption', status: 'sent', error: null },
    { name: 'Rahul', reason: 'decision', status: 'failed', error: 'Mailbox unavailable' },
  ],
};
const lastChange = () => sent.filter(({ key }) => !key.startsWith('GET')).at(-1);

function showAssumption(assumption) {
  routes['GET /api/assumptions/a1'] = [200, assumption];
  routes['GET /api/assumptions/a1/impact'] = [200, []];
  routes['GET /api/workflows'] = [200, [rahuls, scaleUp]];
  open('/assumptions/a1');
}

test('a workflow is written one step per line', async () => {
  routes['GET /api/workflows'] = [200, []];
  routes['POST /api/workflows'] = [201, scaleUp];
  open('/workflows');

  await userEvent.click(await screen.findByRole('button', { name: 'Save workflow' }));
  expect(screen.getByText('Add at least one step')).toBeTruthy();
  expect(sent.some(({ key }) => key === 'POST /api/workflows')).toBe(false);

  await userEvent.type(screen.getByLabelText('Name'), 'Scale the API');
  await userEvent.type(screen.getByLabelText('Steps'), 'Raise the limit{enter}{enter}  Add a server ');
  routes['GET /api/workflows'] = [200, [scaleUp]];
  await userEvent.click(screen.getByRole('button', { name: 'Save workflow' }));

  expect(lastChange().body).toEqual({ name: 'Scale the API', steps: ['Raise the limit', 'Add a server'] });
  expect(await screen.findByRole('heading', { name: 'Scale the API' })).toBeTruthy();
});

test('only the writer is offered to delete a workflow', async () => {
  routes['GET /api/workflows'] = [200, [rahuls, scaleUp]];
  routes['DELETE /api/workflows/w1'] = [204];
  open('/workflows');

  const theirs = within((await screen.findByRole('heading', { name: 'Rahul’s plan' })).closest('li'));
  expect(theirs.queryByRole('button', { name: /Delete/ })).toBeNull();

  const mine = within(screen.getByRole('heading', { name: 'Scale the API' }).closest('li'));
  await userEvent.click(mine.getByRole('button', { name: 'Delete Scale the API' }));
  routes['GET /api/workflows'] = [200, [rahuls]];
  await userEvent.click(mine.getByRole('button', { name: 'Delete workflow' }));
  await expect.poll(() => screen.queryByText('Scale the API')).toBeNull();
});

test('an assumption is linked to one of your own workflows', async () => {
  routes['PUT /api/assumptions/a1/workflow'] = [200, { ...traffic, workflow: { _id: 'w1', name: 'Scale the API', ownerId: 'u1' } }];
  showAssumption(traffic);

  const choice = await screen.findByLabelText('Your workflow');
  // Someone else's workflow is not offered.
  expect(within(choice).queryByText('Rahul’s plan')).toBeNull();
  await userEvent.selectOptions(choice, 'w1');
  await userEvent.click(screen.getByRole('button', { name: 'Link workflow' }));

  expect(lastChange()).toEqual({ key: 'PUT /api/assumptions/a1/workflow', body: { workflowId: 'w1' } });
  expect(await screen.findByText('Scale the API', { selector: 'strong' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Unlink' })).toBeTruthy();
});

test('a repair shows its steps and who was emailed, and a step can be ticked', async () => {
  const ticked = { ...repair, steps: repair.steps.map((step) => ({ ...step, doneBy: 'Asha', doneAt: '2026-12-10T12:00:00Z' })), status: 'finished', finishedAt: '2026-12-10T12:00:00Z' };
  routes['POST /api/repairs/r1/steps/0'] = [200, ticked];
  showAssumption({ ...traffic, workflow: { _id: 'w1', name: 'Scale the API', ownerId: 'u1' }, repair });

  expect(await screen.findByText('1 of 2 steps done')).toBeTruthy();
  expect(screen.getByText(/Done by Rahul/)).toBeTruthy();
  expect(screen.getByText(/Emailed Asha/)).toBeTruthy();
  expect(screen.getByText(/Could not email Rahul: Mailbox unavailable/)).toBeTruthy();

  await userEvent.click(screen.getByLabelText('Raise the limit'));
  expect(lastChange()).toEqual({ key: 'POST /api/repairs/r1/steps/0', body: { done: true } });
  // Once the work is done, the next step is to check the assumption holds again.
  expect(await screen.findByText(/Repair finished/)).toBeTruthy();
  expect(screen.getByLabelText('It still holds').checked).toBe(true);
  expect(screen.getByLabelText('Raise the limit').disabled).toBe(true);
});

test('failed emails can be sent again', async () => {
  const resent = { ...repair, emails: repair.emails.map((email) => ({ ...email, status: 'sent', error: null })) };
  routes['POST /api/repairs/r1/emails'] = [200, resent];
  showAssumption({ ...traffic, repair });

  await userEvent.click(await screen.findByRole('button', { name: 'Send again' }));
  expect(await screen.findByText(/Emailed Rahul/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Send again' })).toBeNull();
});

test('a decision at risk shows how far the repair has got', async () => {
  routes['GET /api/decisions/d1'] = [200, {
    _id: 'd1',
    title: 'Run one API server',
    choice: 'Cheaper',
    owner: 'Rahul',
    status: 'active',
    health: 'at-risk',
    assumptions: [],
    dependsOn: [],
    dependents: [],
    attention: [{
      assumption: { _id: 'a1', statement: 'Traffic stays low', owner: 'Asha', state: 'broken' },
      path: [{ _id: 'd1', title: 'Run one API server' }],
      repair: { _id: 'r1', status: 'open', done: 1, total: 3 },
    }],
  }];
  open('/decisions/d1');
  expect(await screen.findByText('Repair under way: 1 of 3 steps done')).toBeTruthy();
});

describe('the team page while open', () => {
  let streams;
  class FakeEventSource {
    constructor(url) {
      this.url = url;
      this.listeners = {};
      this.closed = false;
      streams.push(this);
    }
    addEventListener(name, listener) {
      this.listeners[name] = listener;
    }
    close() {
      this.closed = true;
    }
    emit(name, data) {
      this.listeners[name]?.({ data: JSON.stringify(data) });
    }
  }

  beforeEach(() => {
    streams = [];
    vi.stubGlobal('EventSource', FakeEventSource);
  });
  afterEach(() => vi.unstubAllGlobals());

  test('shows someone who joins without a refresh', async () => {
    const { unmount } = open('/team');
    await screen.findByRole('heading', { name: 'Orders' });
    expect(streams[0].url).toBe('/api/team/events');

    const meera = { _id: 'u3', name: 'Meera', email: 'meera@example.com', isOwner: false };
    routes['GET /api/team'] = [200, { ...team, members: [...team.members, meera] }];
    act(() => streams[0].emit('member-joined', { name: 'Meera' }));

    expect(await screen.findByText('Meera')).toBeTruthy();
    expect(screen.getByText('Meera joined the team.')).toBeTruthy();
    unmount();
    expect(streams[0].closed).toBe(true);
  });
});
