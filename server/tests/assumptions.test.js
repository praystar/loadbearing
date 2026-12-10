import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { Assumption } from '../src/models/Assumption.js';
import {
  addAssumption, addDecision, api, assumptionBody, breakIt, check, clearData, closeTestDatabase,
  daysFromToday, openTestDatabase,
} from './helpers.js';

const fieldsOf = (response) => response.body.error.details.map(({ field }) => field).sort();

describe('assumptions API', () => {
  before(() => openTestDatabase('assumptions'));
  beforeEach(clearData);
  after(closeTestDatabase);

  it('creates an assumption and stores it as holding', async () => {
    const response = await api.post('/api/assumptions').send(assumptionBody({ owner: '  Asha ' }));

    assert.equal(response.status, 201);
    const stored = await Assumption.findById(response.body._id).lean();
    assert.equal(stored.owner, 'Asha');
    assert.equal(stored.status, 'holding');
    assert.deepEqual(stored.checks, []);
  });

  it('names every invalid field', async () => {
    const response = await api
      .post('/api/assumptions')
      .send({ statement: ' ', owner: 'Asha', confidence: 'certain', reviewBy: '2026-02-30' });

    assert.equal(response.status, 400);
    assert.deepEqual(fieldsOf(response), ['confidence', 'reviewBy', 'signpost', 'statement']);
    assert.equal(await Assumption.countDocuments(), 0);
  });

  it('does not let a client set the status directly', async () => {
    const { _id } = await addAssumption({ status: 'broken' });
    assert.equal((await Assumption.findById(_id)).status, 'holding');
  });

  it('lists each assumption with its state and how many decisions it holds up', async () => {
    const base = await addAssumption({ statement: 'Base', reviewBy: daysFromToday(-1) });
    await addAssumption({ statement: 'Unused' });
    const first = await addDecision({ assumptions: [base._id] });
    await addDecision({ title: 'Second', dependsOn: [first._id] });

    const { body } = await api.get('/api/assumptions');
    assert.deepEqual(
      body.map(({ statement, state, load }) => [statement, state, load]),
      [['Base', 'overdue', 2], ['Unused', 'holding', 0]],
    );
  });

  it('filters by state', async () => {
    await addAssumption({ statement: 'Late', reviewBy: daysFromToday(-1) });
    await breakIt(await addAssumption({ statement: 'Gone' }));
    await addAssumption({ statement: 'Fine' });

    for (const [state, expected] of [['overdue', 'Late'], ['broken', 'Gone'], ['holding', 'Fine']]) {
      const { body } = await api.get('/api/assumptions').query({ state });
      assert.deepEqual(body.map(({ statement }) => statement), [expected]);
    }
  });

  it('treats special characters in a search as plain text', async () => {
    await addAssumption({ statement: 'Costs stay low (under $50)' });
    await addAssumption({ statement: 'Team stays small' });

    const literal = await api.get('/api/assumptions').query({ search: '($' });
    assert.equal(literal.body.length, 0);
    const match = await api.get('/api/assumptions').query({ search: '(under $' });
    assert.equal(match.body.length, 1);
    const wildcard = await api.get('/api/assumptions').query({ search: '.*' });
    assert.equal(wildcard.body.length, 0);
  });

  it('updates the details but keeps the check history', async () => {
    const assumption = await addAssumption();
    await breakIt(assumption);
    const response = await api
      .put(`/api/assumptions/${assumption._id}`)
      .send(assumptionBody({ owner: 'Meera' }));

    assert.equal(response.status, 200);
    const stored = await Assumption.findById(assumption._id);
    assert.equal(stored.owner, 'Meera');
    assert.equal(stored.status, 'broken');
    assert.equal(stored.checks.length, 1);
  });

  it('deletes an unused assumption', async () => {
    const { _id } = await addAssumption();
    assert.equal((await api.delete(`/api/assumptions/${_id}`)).status, 204);
    assert.equal((await api.get(`/api/assumptions/${_id}`)).status, 404);
  });

  it('keeps an assumption that a decision rests on', async () => {
    const assumption = await addAssumption();
    await addDecision({ assumptions: [assumption._id] });

    const response = await api.delete(`/api/assumptions/${assumption._id}`);
    assert.equal(response.status, 409);
    assert.equal(response.body.error.code, 'IN_USE');
    assert.ok(await Assumption.exists({ _id: assumption._id }));
  });
});

describe('checking an assumption', () => {
  before(() => openTestDatabase('checks'));
  beforeEach(clearData);
  after(closeTestDatabase);

  it('marks it broken and records why', async () => {
    const assumption = await addAssumption();
    const response = await breakIt(assumption);

    assert.equal(response.status, 201);
    assert.equal(response.body.state, 'broken');
    const [entry] = (await Assumption.findById(assumption._id)).checks;
    assert.equal(entry.result, 'broke');
    assert.equal(entry.note, 'Peak reached 80 per second');
    assert.ok(entry.at instanceof Date);
  });

  it('renews an overdue assumption that still holds', async () => {
    const assumption = await addAssumption({ reviewBy: daysFromToday(-5) });
    const reviewBy = daysFromToday(60);
    const { body } = await check(assumption, { result: 'held', note: 'Peak 20', by: 'Asha', reviewBy });

    assert.equal(body.state, 'holding');
    assert.equal(body.reviewBy, reviewBy);
  });

  it('can restore a broken assumption and keeps both checks in order', async () => {
    const assumption = await addAssumption();
    await breakIt(assumption);
    const { body } = await check(assumption, {
      result: 'held', note: 'Cache added', by: 'Asha', reviewBy: daysFromToday(10),
    });

    assert.equal(body.state, 'holding');
    assert.deepEqual(body.checks.map(({ result }) => result), ['broke', 'held']);
  });

  it('asks for a next review date that is not in the past when it held', async () => {
    const assumption = await addAssumption();
    for (const reviewBy of [undefined, daysFromToday(-1)]) {
      const response = await check(assumption, { result: 'held', note: 'Fine', by: 'Asha', reviewBy });
      assert.equal(response.status, 400);
      assert.deepEqual(fieldsOf(response), ['reviewBy']);
    }
  });

  it('needs a note, so the history says what was seen', async () => {
    const response = await check(await addAssumption(), { result: 'broke', by: 'Asha' });
    assert.equal(response.status, 400);
    assert.deepEqual(fieldsOf(response), ['note']);
  });

  it('keeps both checks when two arrive together', async () => {
    const assumption = await addAssumption();
    await Promise.all([breakIt(assumption), breakIt(assumption)]);
    assert.equal((await Assumption.findById(assumption._id)).checks.length, 2);
  });

  it('returns 404 for an unknown assumption', async () => {
    assert.equal((await breakIt({ _id: 'a'.repeat(24) })).status, 404);
  });
});

describe('impact', () => {
  before(() => openTestDatabase('impact'));
  beforeEach(clearData);
  after(closeTestDatabase);

  it('names every affected decision and the path to it', async () => {
    const assumption = await addAssumption();
    const one = await addDecision({ title: 'One server', assumptions: [assumption._id] });
    const two = await addDecision({ title: 'Local sessions', dependsOn: [one._id] });
    await addDecision({ title: 'Unrelated', assumptions: [(await addAssumption())._id] });

    const { body } = await api.get(`/api/assumptions/${assumption._id}/impact`);
    assert.deepEqual(
      body.map(({ decision, path }) => [decision._id, path.map(({ title }) => title)]),
      [[one._id, ['One server']], [two._id, ['One server', 'Local sessions']]],
    );
  });

  it('returns 404 for an unknown assumption', async () => {
    assert.equal((await api.get(`/api/assumptions/${'a'.repeat(24)}/impact`)).status, 404);
  });
});
