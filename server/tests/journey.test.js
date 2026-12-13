import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import nodemailer from 'nodemailer';
import { useTransport } from '../src/services/mailer.js';
import {
  browser, clearAccounts, closeTestDatabase, daysFromToday, openTestDatabase, signUpBody,
} from './helpers.js';

/** A real Nodemailer transport that keeps messages instead of sending them. */
const mail = [];
const keepMail = () => nodemailer.createTransport({
  name: 'test',
  version: '1',
  send(message, done) {
    mail.push(message.data);
    done(null, { messageId: String(mail.length) });
  },
});

before(async () => {
  await openTestDatabase('journey');
  await clearAccounts();
  useTransport(keepMail());
});
after(async () => {
  useTransport(null);
  await closeTestDatabase();
});

/** Sends one request and checks its status, so a failure names the step that broke. */
async function step(name, call, status) {
  const response = await call;
  assert.equal(response.status, status, `${name}: ${JSON.stringify(response.body)}`);
  return response.body;
}

test('one team goes through every part of the app, start to finish', async () => {
  const asha = browser();
  const priya = browser();

  // Accounts and the team.
  const owner = await step('owner signs up', asha.post('/api/account').send(signUpBody({ name: 'Asha' })), 201);
  await step('owner starts a team', asha.post('/api/team').send({ name: 'Orders' }), 201);

  // Inviting by email: only the invited address can use it.
  const sent = await step('owner invites Priya', asha.post('/api/team/invitations').send({ email: 'Priya@Gmail.com' }), 201);
  assert.equal(sent.emailed, true);
  const invitation = mail.find(({ to }) => to === 'priya@gmail.com');
  assert.match(invitation.subject, /Asha invited you to Orders on Loadbearing/);
  const code = sent.link.split('/join/')[1];
  const shown = await step('Priya opens the link', priya.get(`/api/invites/${code}`), 200);
  assert.equal(shown.email, 'p…@gmail.com');
  const member = await step('Priya signs up', priya.post('/api/account').send(signUpBody({ name: 'Priya', email: 'priya@gmail.com' })), 201);
  const joined = await step('Priya joins', priya.post('/api/team/join').send({ code }), 200);
  assert.equal(joined.members.length, 2);
  await step('the invitation is used up', priya.get(`/api/invites/${code}`), 404);

  // Assumptions and decisions.
  const assumption = (statement) => ({
    statement, ownerId: owner._id, confidence: 'medium', signpost: 'Weekly peak', reviewBy: daysFromToday(30),
  });
  const traffic = await step('owner adds an assumption', asha.post('/api/assumptions').send(assumption('Traffic stays low')), 201);
  const spare = await step('owner adds another', asha.post('/api/assumptions').send(assumption('Nobody needs exports')), 201);
  const decision = await step('owner records a decision', asha.post('/api/decisions').send({
    title: 'Run one API server', choice: 'One is enough for now.', ownerId: member._id,
    assumptions: [traffic._id], dependsOn: [],
  }), 201);
  const edited = await step('owner edits the assumption', asha.put(`/api/assumptions/${traffic._id}`).send({
    ...assumption('Traffic stays under 50 per second'), confidence: 'high',
  }), 200);
  assert.equal(edited.confidence, 'high');
  await step('owner deletes the unused one', asha.delete(`/api/assumptions/${spare._id}`), 204);
  await step('the deleted one is gone', asha.get(`/api/assumptions/${spare._id}`), 404);
  const list = await step('Priya sees the team list', priya.get('/api/assumptions'), 200);
  assert.deepEqual(list.map(({ statement }) => statement), ['Traffic stays under 50 per second']);

  // Checks, a workflow, and the repair that starts when it breaks.
  const held = await step('Priya records that it held', priya.post(`/api/assumptions/${traffic._id}/checks`).send({
    result: 'held', note: 'Peak was 20', reviewBy: daysFromToday(14),
  }), 201);
  assert.equal(held.status, 'holding');
  const workflow = await step('owner writes a workflow', asha.post('/api/workflows').send({
    name: 'Scale the API', steps: ['Add a second server'],
  }), 201);
  await step('owner links it', asha.put(`/api/assumptions/${traffic._id}/workflow`).send({ workflowId: workflow._id }), 200);
  mail.length = 0;
  const broke = await step('owner marks it broken', asha.post(`/api/assumptions/${traffic._id}/checks`).send({
    result: 'broke', note: 'Peak reached 80',
  }), 201);
  assert.equal(broke.repair.status, 'open');
  assert.equal(mail.filter(({ to }) => to === 'priya@gmail.com').length, 1, 'the decision owner is emailed once');
  const workflows = await step('the workflow is listed', priya.get('/api/workflows'), 200);
  assert.deepEqual(workflows.map(({ name }) => name), ['Scale the API']);
  const atRisk = await step('the overview shows the damage', asha.get('/api/overview'), 200);
  assert.deepEqual(atRisk.assumptions, { holding: 0, overdue: 0, broken: 1 });
  assert.equal(atRisk.decisions['at-risk'], 1);
  assert.equal(atRisk.broken[0].impact[0].decision.title, decision.title);

  const finished = await step('Priya ticks the last step', priya.post(`/api/repairs/${broke.repair._id}/steps/0`).send({ done: true }), 200);
  assert.equal(finished.status, 'finished');
  await step('owner checks it held again', asha.post(`/api/assumptions/${traffic._id}/checks`).send({
    result: 'held', note: 'Two servers now', reviewBy: daysFromToday(30),
  }), 201);
  const calm = await step('the overview is calm again', asha.get('/api/overview'), 200);
  assert.deepEqual(calm.assumptions, { holding: 1, overdue: 0, broken: 0 });
  assert.equal(calm.decisions['at-risk'], 0);

  // Leaving.
  await step('Priya leaves', priya.delete(`/api/team/members/${member._id}`), 204);
  const after = await step('Priya no longer sees team data', priya.get('/api/assumptions'), 403);
  assert.equal(after.error.code, 'NO_TEAM');
  const team = await step('the owner sees one member', asha.get('/api/team'), 200);
  assert.equal(team.members.length, 1);
});
