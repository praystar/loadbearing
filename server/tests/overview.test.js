import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  addAssumption, addDecision, api, breakIt, clearData, closeTestDatabase, daysFromToday,
  openTestDatabase,
} from './helpers.js';

const statements = (items) => items.map(({ statement }) => statement);

describe('overview API', () => {
  before(() => openTestDatabase('overview'));
  beforeEach(clearData);
  after(closeTestDatabase);

  it('is all zeros and empty lists without data', async () => {
    const { status, body } = await api.get('/api/overview');
    assert.equal(status, 200);
    assert.deepEqual(body, {
      assumptions: { holding: 0, overdue: 0, broken: 0 },
      decisions: { sound: 0, unverified: 0, 'at-risk': 0 },
      broken: [],
      dueSoon: [],
      mostLoad: [],
    });
  });

  it('summarises what is broken, what is due and what carries the most', async () => {
    const big = await addAssumption({ statement: 'Big', reviewBy: daysFromToday(90) });
    const small = await addAssumption({ statement: 'Small', reviewBy: daysFromToday(3) });
    const late = await addAssumption({ statement: 'Late', reviewBy: daysFromToday(-2) });
    const first = await addDecision({ title: 'First', assumptions: [big._id] });
    await addDecision({ title: 'Second', dependsOn: [first._id] });
    await addDecision({ title: 'Third', assumptions: [small._id] });
    await addDecision({ title: 'Fourth', assumptions: [late._id] });
    await breakIt(big);

    const { body } = await api.get('/api/overview');
    assert.deepEqual(body.assumptions, { holding: 1, overdue: 1, broken: 1 });
    assert.deepEqual(body.decisions, { sound: 1, unverified: 1, 'at-risk': 2 });
    assert.deepEqual(statements(body.broken), ['Big']);
    assert.deepEqual(body.broken[0].impact.map(({ decision }) => decision.title), ['First', 'Second']);
    assert.deepEqual(statements(body.dueSoon), ['Late', 'Small']);
    assert.equal(body.mostLoad[0].statement, 'Big');
    assert.equal(body.mostLoad[0].load, 2);
  });
});

describe('error responses', () => {
  before(() => openTestDatabase('errors'));
  after(closeTestDatabase);

  it('returns 400 for a malformed id', async () => {
    assert.equal((await api.get('/api/decisions/nope')).status, 400);
  });

  it('returns 404 for an unknown route', async () => {
    const response = await api.get('/api/nope');
    assert.equal(response.status, 404);
    assert.equal(response.body.error.code, 'NOT_FOUND');
  });

  it('returns 400 for broken JSON', async () => {
    const response = await api
      .post('/api/decisions')
      .set('Content-Type', 'application/json')
      .send('{"title":');
    assert.equal(response.status, 400);
    assert.equal(response.body.error.message, 'Request body is not valid JSON');
  });

  it('returns 413 for a request body over the limit', async () => {
    const response = await api.post('/api/decisions').send({ title: 'x'.repeat(21 * 1024) });
    assert.equal(response.status, 413);
    assert.equal(response.body.error.code, 'TOO_LARGE');
  });
});
