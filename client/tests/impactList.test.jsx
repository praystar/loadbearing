import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test } from 'vitest';
import { ImpactList } from '../src/components/ImpactList.jsx';

afterEach(cleanup);

test('each decision is listed under the one that passes the risk to it', () => {
  const server = { _id: 'd1', title: 'One server', owner: 'Rahul' };
  const currency = { _id: 'd2', title: 'One currency', owner: 'Kabir' };
  const sessions = { _id: 'd3', title: 'Sessions in memory', owner: 'Asha' };
  // The API sends the nearest decisions first, so the branches arrive mixed together.
  const impact = [
    { decision: server, path: [server] },
    { decision: currency, path: [currency] },
    { decision: sessions, path: [server, sessions] },
  ];
  render(<MemoryRouter><ImpactList impact={impact} /></MemoryRouter>);

  const branch = (name) => screen.getByRole('link', { name }).closest('li');
  expect(within(branch('One server')).queryByRole('link', { name: 'Sessions in memory' })).toBeTruthy();
  expect(within(branch('One currency')).queryByRole('link', { name: 'Sessions in memory' })).toBeNull();
});
