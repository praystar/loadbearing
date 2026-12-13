import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { open, routes, sent } from './helpers.jsx';

const draft = {
  name: 'Rotate the payments key',
  steps: ['Make a new key', 'Swap it in the settings', 'Revoke the old key'],
  sources: [
    { kind: 'workflow', id: 'w1', title: 'Rotate payments API key' },
    { kind: 'assumption', id: 'a1', title: 'The payments API key never expires' },
  ],
};

async function askFor(text) {
  routes['GET /api/workflows'] = [200, []];
  open('/workflows');
  await userEvent.type(await screen.findByLabelText('Describe the workflow'), text);
  await userEvent.click(screen.getByRole('button', { name: 'Draft it' }));
}

test('a draft fills the form and says what it drew on, without saving', async () => {
  routes['POST /api/workflows/draft'] = [200, draft];
  await askFor('rotate the payments key');

  expect(await screen.findByDisplayValue('Rotate the payments key')).toBeTruthy();
  expect(screen.getByLabelText('Steps').value).toBe(draft.steps.join('\n'));
  expect(screen.getByText('Rotate payments API key')).toBeTruthy();
  expect(screen.getByText('The payments API key never expires')).toBeTruthy();
  expect(sent.find(({ key }) => key === 'POST /api/workflows/draft').body).toEqual({ request: 'rotate the payments key' });
  expect(sent.some(({ key }) => key === 'POST /api/workflows')).toBe(false);
});

test('the server’s reason is shown when it cannot draft', async () => {
  routes['POST /api/workflows/draft'] = [503, { error: { code: 'AI_OFF', message: 'The AI assistant is off on this server.' } }];
  await askFor('rotate the payments key');

  expect((await screen.findByRole('alert')).textContent).toBe('The AI assistant is off on this server.');
  expect(screen.getByLabelText('Name').value).toBe('');
});

test('an empty description is caught before asking the server', async () => {
  routes['GET /api/workflows'] = [200, []];
  open('/workflows');
  await userEvent.click(await screen.findByRole('button', { name: 'Draft it' }));

  expect(screen.getByText('Describe the workflow first')).toBeTruthy();
  expect(sent.some(({ key }) => key === 'POST /api/workflows/draft')).toBe(false);
});
