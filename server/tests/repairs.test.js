import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import nodemailer from 'nodemailer';
import { Assumption } from '../src/models/Assumption.js';
import { Repair } from '../src/models/Repair.js';
import { Workflow } from '../src/models/Workflow.js';
import { useTransport } from '../src/services/mailer.js';
import {
  addAssumption, addDecision, api, breakIt, check, clearData, closeTestDatabase, daysFromToday,
  member, openTestDatabase, signUp,
} from './helpers.js';

const steps = ['Raise the rate limit', 'Add a second server', 'Watch the next weekly peak'];
const addWorkflow = async (overrides = {}, agent = api) => {
  const response = await agent.post('/api/workflows').send({ name: 'Scale the API', steps, ...overrides });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body;
};
const link = (assumption, workflowId, agent = api) =>
  agent.put(`/api/assumptions/${assumption._id}/workflow`).send({ workflowId });
const tick = (repair, index, done = true, agent = api) =>
  agent.post(`/api/repairs/${repair._id}/steps/${index}`).send({ done });

/** A real Nodemailer transport that keeps messages instead of sending them. */
let sent = [];
let failFor = '';
const fakeTransport = () => nodemailer.createTransport({
  name: 'test',
  version: '1',
  send(mail, done) {
    const to = String(mail.data.to);
    if (failFor && to.includes(failFor)) return done(new Error('Mailbox unavailable'));
    sent.push(mail.data);
    return done(null, { messageId: String(sent.length) });
  },
});

describe('repair checklists', () => {
  let rahul;

  before(async () => {
    await openTestDatabase('repairs');
    rahul = await signUp({ name: 'Rahul' });
    const { body } = await api.get('/api/team');
    await rahul.agent.post('/api/team/join').send({ code: body.inviteCode });
  });
  beforeEach(async () => {
    await clearData();
    await Promise.all([Workflow.deleteMany({}), Repair.deleteMany({})]);
    sent = [];
    failFor = '';
    useTransport(fakeTransport());
  });
  afterEach(() => useTransport(null));
  after(closeTestDatabase);

  describe('workflows', () => {
    it('saves a checklist under the person who wrote it', async () => {
      const workflow = await addWorkflow({ steps: ['  First ', 'Second'] });
      assert.deepEqual(workflow.steps, ['First', 'Second']);
      assert.equal(workflow.owner, 'Asha');

      const { body } = await rahul.agent.get('/api/workflows');
      assert.deepEqual(body.map(({ name, isMine }) => [name, isMine]), [['Scale the API', false]]);
    });

    it('needs a name and at least one step', async () => {
      const response = await api.post('/api/workflows').send({ name: ' ', steps: [] });
      assert.equal(response.status, 400);
      assert.deepEqual(response.body.error.details.map(({ field }) => field).sort(), ['name', 'steps']);
    });

    it('lets only its writer change or delete it', async () => {
      const workflow = await addWorkflow();
      const path = `/api/workflows/${workflow._id}`;
      assert.equal((await rahul.agent.put(path).send({ name: 'Mine now', steps })).status, 403);
      assert.equal((await rahul.agent.delete(path)).status, 403);
      assert.equal((await api.put(path).send({ name: 'Renamed', steps })).body.name, 'Renamed');
    });

    it('unlinks a deleted workflow but keeps repairs already started', async () => {
      const workflow = await addWorkflow();
      const assumption = await addAssumption();
      await link(assumption, workflow._id);
      await breakIt(assumption);

      assert.equal((await api.delete(`/api/workflows/${workflow._id}`)).status, 204);
      const { body } = await api.get(`/api/assumptions/${assumption._id}`);
      assert.equal(body.workflow, null);
      assert.equal(body.repair.steps.length, 3);
    });
  });

  describe('linking', () => {
    it('lets the writer link their workflow to an assumption', async () => {
      const workflow = await addWorkflow();
      const assumption = await addAssumption();

      const response = await link(assumption, workflow._id);
      assert.equal(response.status, 200);
      assert.deepEqual(response.body.workflow, { _id: workflow._id, name: 'Scale the API', ownerId: member._id });
    });

    it('does not let anyone link a workflow someone else wrote', async () => {
      const workflow = await addWorkflow();
      const assumption = await addAssumption();

      const response = await link(assumption, workflow._id, rahul.agent);
      assert.equal(response.status, 403);
      assert.equal(response.body.error.code, 'NOT_YOUR_WORKFLOW');
    });

    it('lets the assumption owner unlink it', async () => {
      const workflow = await addWorkflow({}, rahul.agent);
      const assumption = await addAssumption();
      await link(assumption, workflow._id, rahul.agent);

      const response = await link(assumption, null);
      assert.equal(response.status, 200);
      assert.equal(response.body.workflow, null);
    });

    it('rejects a workflow from another team', async () => {
      const outsider = await signUp({ name: 'Kabir' });
      await outsider.agent.post('/api/team').send({ name: 'Payments' });
      const theirs = await addWorkflow({}, outsider.agent);

      assert.equal((await link(await addAssumption(), theirs._id)).status, 404);
    });
  });

  describe('when an assumption breaks', () => {
    async function brokenWithRepair() {
      const workflow = await addWorkflow();
      const assumption = await addAssumption();
      await link(assumption, workflow._id);
      const response = await breakIt(assumption);
      assert.equal(response.status, 201);
      return { assumption, repair: response.body.repair };
    }

    it('starts a repair with its own copy of the steps', async () => {
      const { repair } = await brokenWithRepair();
      assert.equal(repair.status, 'open');
      assert.equal(repair.workflow, 'Scale the API');
      assert.equal(repair.startedBy, 'Asha');
      assert.deepEqual(repair.steps.map(({ text, doneBy }) => [text, doneBy]), steps.map((s) => [s, null]));
    });

    it('starts nothing when no workflow is linked', async () => {
      const response = await breakIt(await addAssumption());
      assert.equal(response.body.repair, null);
      assert.equal(sent.length, 0);
    });

    it('keeps one open repair however often it is marked broken', async () => {
      const { assumption } = await brokenWithRepair();
      await Promise.all([breakIt(assumption), breakIt(assumption)]);
      assert.equal(await Repair.countDocuments(), 1);
    });

    it('emails the assumption owner and each affected decision owner once', async () => {
      const assumption = await addAssumption();
      const first = await addDecision({ assumptions: [assumption._id], ownerId: rahul.account._id });
      await addDecision({ title: 'Later', dependsOn: [first._id], ownerId: rahul.account._id });
      await addDecision({ title: 'Mine', assumptions: [assumption._id] });
      await link(assumption, (await addWorkflow())._id);

      const { body } = await breakIt(assumption);
      assert.deepEqual(sent.map(({ to }) => to).sort(), [member.email, rahul.account.email].sort());
      const rahulsMail = sent.find(({ to }) => to === rahul.account.email);
      assert.match(rahulsMail.subject, /Traffic stays under 50 requests per second/);
      assert.match(rahulsMail.text, /Run one API server/);
      assert.match(rahulsMail.text, /Later/);
      assert.match(rahulsMail.text, /Raise the rate limit/);
      assert.deepEqual(
        body.repair.emails.map(({ name, status }) => [name, status]).sort(),
        [['Asha', 'sent'], ['Rahul', 'sent']],
      );
    });

    it('keeps the check when an email fails, and can send it again', async () => {
      failFor = member.email;
      const { assumption, repair } = await brokenWithRepair();

      assert.equal((await Assumption.findById(assumption._id)).status, 'broken');
      assert.deepEqual(repair.emails.map(({ status, error }) => [status, error]), [['failed', 'Mailbox unavailable']]);

      failFor = '';
      const again = await api.post(`/api/repairs/${repair._id}/emails`);
      assert.equal(again.status, 200);
      assert.deepEqual(again.body.emails.map(({ status }) => status), ['sent']);
      assert.equal(sent.length, 1);
    });

    it('records the failure when email is not set up', async () => {
      useTransport(null);
      const { repair } = await brokenWithRepair();
      assert.equal(repair.emails[0].status, 'failed');
      assert.match(repair.emails[0].error, /not set up/);
    });
  });

  describe('working through a repair', () => {
    let assumption;
    let repair;

    beforeEach(async () => {
      assumption = await addAssumption();
      await link(assumption, (await addWorkflow())._id);
      repair = (await breakIt(assumption)).body.repair;
    });

    it('records who ticked each step, and lets it be unticked', async () => {
      const ticked = await tick(repair, 1, true, rahul.agent);
      assert.equal(ticked.status, 200);
      assert.equal(ticked.body.steps[1].doneBy, 'Rahul');
      assert.ok(ticked.body.steps[1].doneAt);

      const unticked = await tick(repair, 1, false);
      assert.equal(unticked.body.steps[1].doneBy, null);
    });

    it('finishes when the last step is ticked, and then asks for a held check', async () => {
      await tick(repair, 0);
      await tick(repair, 2);
      const last = await tick(repair, 1);
      assert.equal(last.body.status, 'finished');
      assert.ok(last.body.finishedAt);

      // Finished work is history, so it cannot be changed.
      assert.equal((await tick(repair, 0, false)).status, 409);
      const { body } = await api.get(`/api/assumptions/${assumption._id}`);
      assert.equal(body.state, 'broken');
      assert.equal(body.repair.status, 'finished');

      // Breaking again after a finished repair starts a fresh one.
      await breakIt(assumption);
      assert.equal(await Repair.countDocuments({ status: 'open' }), 1);
    });

    it('rejects a step that does not exist', async () => {
      assert.equal((await tick(repair, 3)).status, 404);
      assert.equal((await tick(repair, -1)).status, 400);
    });

    it('shows its progress on the decisions at risk', async () => {
      const decision = await addDecision({ assumptions: [assumption._id] });
      await tick(repair, 0);

      const { body } = await api.get(`/api/decisions/${decision._id}`);
      assert.deepEqual(body.attention[0].repair, { _id: repair._id, status: 'open', done: 1, total: 3 });
    });

    it('is removed with its assumption', async () => {
      assert.equal((await api.delete(`/api/assumptions/${assumption._id}`)).status, 204);
      assert.equal(await Repair.countDocuments(), 0);
    });

    it('is hidden from other teams', async () => {
      const outsider = await signUp({ name: 'Kabir' });
      await outsider.agent.post('/api/team').send({ name: 'Payments' });
      assert.equal((await tick(repair, 0, true, outsider.agent)).status, 404);
    });
  });

  it('asks for the next review date only on a held check, as before', async () => {
    const assumption = await addAssumption();
    const response = await check(assumption, { result: 'held', note: 'Fine', reviewBy: daysFromToday(10) });
    assert.equal(response.status, 201);
    assert.equal(response.body.repair, null);
  });
});
