import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { Decision } from '../src/models/Decision.js';
import {
  addAssumption, addDecision, api, breakIt, clearData, closeTestDatabase, daysFromToday,
  decisionBody, openTestDatabase,
} from './helpers.js';

const UNKNOWN_ID = 'a'.repeat(24);

describe('decisions API', () => {
  let assumption;

  before(() => openTestDatabase('decisions'));
  beforeEach(async () => {
    await clearData();
    assumption = await addAssumption();
  });
  after(closeTestDatabase);

  it('creates a decision and stores what it rests on', async () => {
    const { _id, health } = await addDecision({ assumptions: [assumption._id] });
    assert.equal(health, 'sound');
    const stored = await Decision.findById(_id).lean();
    assert.deepEqual(stored.assumptions.map(String), [assumption._id]);
    assert.equal(stored.status, 'active');
  });

  it('needs at least one assumption or earlier decision', async () => {
    const response = await api.post('/api/decisions').send(decisionBody());
    assert.equal(response.status, 400);
    assert.equal(response.body.error.details[0].field, 'assumptions');
  });

  it('rejects links to records that do not exist', async () => {
    const response = await api
      .post('/api/decisions')
      .send(decisionBody({ assumptions: [assumption._id, UNKNOWN_ID], dependsOn: [UNKNOWN_ID] }));

    assert.equal(response.status, 400);
    assert.deepEqual(
      response.body.error.details.map(({ field }) => field),
      ['assumptions', 'dependsOn'],
    );
    assert.equal(await Decision.countDocuments(), 0);
  });

  it('stores a repeated link once', async () => {
    const { _id } = await addDecision({ assumptions: [assumption._id, assumption._id] });
    assert.equal((await Decision.findById(_id)).assumptions.length, 1);
  });

  it('rejects an update that would create a loop', async () => {
    const first = await addDecision({ title: 'First', assumptions: [assumption._id] });
    const second = await addDecision({ title: 'Second', dependsOn: [first._id] });
    const response = await api
      .put(`/api/decisions/${first._id}`)
      .send(decisionBody({ assumptions: [assumption._id], dependsOn: [second._id] }));

    assert.equal(response.status, 409);
    assert.equal(response.body.error.code, 'DEPENDENCY_LOOP');
    assert.deepEqual((await Decision.findById(first._id)).dependsOn, []);
  });

  it('passes a broken assumption on to dependent decisions', async () => {
    const first = await addDecision({ title: 'First', assumptions: [assumption._id] });
    const second = await addDecision({ title: 'Second', dependsOn: [first._id] });
    await breakIt(assumption);

    const { body } = await api.get(`/api/decisions/${second._id}`);
    assert.equal(body.health, 'at-risk');
  });

  it('explains broken and overdue assumptions that reach a decision indirectly', async () => {
    const overdue = await addAssumption({
      statement: 'Overdue assumption',
      reviewBy: daysFromToday(-1),
    });
    const brokenBasis = await addDecision({ title: 'Broken basis', assumptions: [assumption._id] });
    const overdueBasis = await addDecision({ title: 'Overdue basis', assumptions: [overdue._id] });
    const final = await addDecision({
      title: 'Final decision',
      dependsOn: [brokenBasis._id, overdueBasis._id],
    });
    await breakIt(assumption);

    const { body } = await api.get(`/api/decisions/${final._id}`);
    const reasons = body.attention.map(({ assumption: item, path }) => [
      item.statement,
      item.state,
      path.map(({ title }) => title),
    ]);
    assert.deepEqual(reasons.sort(([left], [right]) => left.localeCompare(right)), [
      ['Overdue assumption', 'overdue', ['Overdue basis', 'Final decision']],
      [assumption.statement, 'broken', ['Broken basis', 'Final decision']],
    ]);
  });

  it('filters by health', async () => {
    const late = await addAssumption({ reviewBy: daysFromToday(-1) });
    await addDecision({ title: 'Fine', assumptions: [assumption._id] });
    await addDecision({ title: 'Late', assumptions: [late._id] });

    const { body } = await api.get('/api/decisions').query({ health: 'unverified' });
    assert.deepEqual(body.map(({ title }) => title), ['Late']);
  });

  it('shows what one decision rests on and what depends on it', async () => {
    const first = await addDecision({ title: 'First', assumptions: [assumption._id] });
    const second = await addDecision({ title: 'Second', dependsOn: [first._id] });
    await addDecision({ title: 'Third', dependsOn: [second._id] });

    const { body } = await api.get(`/api/decisions/${second._id}`);
    assert.deepEqual(body.dependsOn.map(({ title }) => title), ['First']);
    assert.deepEqual(body.dependents.map(({ title }) => title), ['Third']);
    const { body: base } = await api.get(`/api/decisions/${first._id}`);
    assert.equal(base.assumptions[0].statement, assumption.statement);
    assert.equal(base.assumptions[0].state, 'holding');
  });

  it('takes a superseded decision out of the risk picture', async () => {
    const decision = await addDecision({ assumptions: [assumption._id] });
    await breakIt(assumption);
    const response = await api
      .put(`/api/decisions/${decision._id}`)
      .send(decisionBody({ assumptions: [assumption._id], status: 'superseded' }));

    assert.equal(response.status, 200);
    assert.equal(response.body.health, null);
    const { body } = await api.get(`/api/assumptions/${assumption._id}/impact`);
    assert.deepEqual(body, []);
  });

  it('keeps a decision that another one depends on', async () => {
    const first = await addDecision({ assumptions: [assumption._id] });
    const second = await addDecision({ title: 'Second', dependsOn: [first._id] });

    const blocked = await api.delete(`/api/decisions/${first._id}`);
    assert.equal(blocked.status, 409);
    assert.equal(blocked.body.error.code, 'IN_USE');
    assert.equal((await api.delete(`/api/decisions/${second._id}`)).status, 204);
    assert.equal((await api.delete(`/api/decisions/${first._id}`)).status, 204);
  });

  it('returns 404 for an unknown decision', async () => {
    const body = decisionBody({ assumptions: [assumption._id] });
    assert.equal((await api.get(`/api/decisions/${UNKNOWN_ID}`)).status, 404);
    assert.equal((await api.put(`/api/decisions/${UNKNOWN_ID}`).send(body)).status, 404);
    assert.equal((await api.delete(`/api/decisions/${UNKNOWN_ID}`)).status, 404);
  });
});
