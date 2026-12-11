import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { Assumption } from '../src/models/Assumption.js';
import { Decision } from '../src/models/Decision.js';
import { Team } from '../src/models/Team.js';
import {
  assumptionBody, browser, clearAccounts, closeTestDatabase, decisionBody, openTestDatabase, signUp,
  startTeam,
} from './helpers.js';

const join = (person, code) => person.agent.post('/api/team/join').send({ code });
const getTeam = async ({ agent }) => (await agent.get('/api/team')).body;

describe('teams', () => {
  let owner;

  before(() => openTestDatabase('teams'));
  beforeEach(async () => {
    await clearAccounts();
    owner = await startTeam('Orders', { name: 'Asha' });
  });
  after(closeTestDatabase);

  it('makes the person who starts a team its owner and first member', async () => {
    const team = await getTeam(owner);
    assert.equal(team.name, 'Orders');
    assert.deepEqual(
      team.members.map(({ name, isOwner }) => [name, isOwner]),
      [['Asha', true]],
    );
    const { body } = await owner.agent.get('/api/account');
    assert.deepEqual(body.team, { _id: team._id, name: 'Orders', isOwner: true });
  });

  it('adds someone who opens the invite link', async () => {
    const { inviteCode } = await getTeam(owner);
    const invite = await browser().get(`/api/invites/${inviteCode}`);
    assert.deepEqual(invite.body, { team: 'Orders' });

    const rahul = await signUp({ name: 'Rahul' });
    assert.equal((await join(rahul, inviteCode)).status, 200);
    assert.deepEqual((await getTeam(rahul)).members.map(({ name }) => name), ['Asha', 'Rahul']);
  });

  it('rejects an unknown invite', async () => {
    const rahul = await signUp({ name: 'Rahul' });
    assert.equal((await join(rahul, 'made-up')).status, 404);
    assert.equal((await browser().get('/api/invites/made-up')).status, 404);
  });

  it('keeps a person in one team at a time', async () => {
    const other = await startTeam('Payments');
    const { inviteCode } = await getTeam(owner);

    const joined = await join(other, inviteCode);
    assert.equal(joined.status, 409);
    assert.equal(joined.body.error.code, 'ALREADY_IN_TEAM');
    const started = await owner.agent.post('/api/team').send({ name: 'Second' });
    assert.equal(started.status, 409);
    assert.equal(await Team.countDocuments({ name: 'Second' }), 0);
  });

  it('starts only one team when the button is pressed twice', async () => {
    const { agent } = await signUp();
    const responses = await Promise.all([
      agent.post('/api/team').send({ name: 'Twice' }),
      agent.post('/api/team').send({ name: 'Twice' }),
    ]);
    assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
    assert.equal(await Team.countDocuments({ name: 'Twice' }), 1);
  });

  it('lets only the owner replace the invite link, which ends the old one', async () => {
    const { inviteCode } = await getTeam(owner);
    const rahul = await signUp({ name: 'Rahul' });
    await join(rahul, inviteCode);

    assert.equal((await rahul.agent.post('/api/team/invite')).status, 403);
    const { body } = await owner.agent.post('/api/team/invite');
    assert.notEqual(body.inviteCode, inviteCode);
    assert.equal((await join(await signUp(), inviteCode)).status, 404);
    assert.equal((await join(await signUp(), body.inviteCode)).status, 200);
  });

  it('lets the owner remove a member, who then loses access', async () => {
    const rahul = await signUp({ name: 'Rahul' });
    const meera = await signUp({ name: 'Meera' });
    const { inviteCode } = await getTeam(owner);
    await join(rahul, inviteCode);
    await join(meera, inviteCode);

    const remove = (by, id) => by.agent.delete(`/api/team/members/${id}`);
    assert.equal((await remove(meera, rahul.account._id)).status, 403);
    assert.equal((await remove(owner, rahul.account._id)).status, 204);
    const response = await rahul.agent.get('/api/assumptions');
    assert.equal(response.status, 403);
    assert.equal(response.body.error.code, 'NO_TEAM');
    assert.equal((await remove(owner, rahul.account._id)).status, 404);
    // They may still have the old link, so it must not let them straight back in.
    assert.equal((await join(rahul, inviteCode)).status, 404);
  });

  it('lets a member leave, but not the owner', async () => {
    const rahul = await signUp({ name: 'Rahul' });
    await join(rahul, (await getTeam(owner)).inviteCode);

    const leave = ({ agent, account }) => agent.delete(`/api/team/members/${account._id}`);
    assert.equal((await leave(rahul)).status, 204);
    const response = await leave(owner);
    assert.equal(response.status, 409);
    assert.equal(response.body.error.code, 'OWNER_CANNOT_LEAVE');
  });
});

describe('who can see and change records', () => {
  let orders;
  let payments;
  let assumption;
  let decision;

  const create = async ({ agent }, path, body) => {
    const response = await agent.post(path).send(body);
    assert.equal(response.status, 201, JSON.stringify(response.body));
    return response.body;
  };

  before(() => openTestDatabase('separation'));
  beforeEach(async () => {
    await clearAccounts();
    orders = await startTeam('Orders', { name: 'Asha' });
    payments = await startTeam('Payments', { name: 'Kabir' });
    assumption = await create(orders, '/api/assumptions', assumptionBody({ ownerId: orders.account._id }));
    decision = await create(orders, '/api/decisions', decisionBody({
      ownerId: orders.account._id, assumptions: [assumption._id],
    }));
  });
  after(closeTestDatabase);

  it('needs a signed-in person with a team', async () => {
    const { agent } = await signUp();
    for (const path of ['/api/overview', '/api/assumptions', '/api/decisions']) {
      assert.equal((await browser().get(path)).status, 401, path);
      assert.equal((await agent.get(path)).status, 403, path);
    }
  });

  it('shows a team only its own records', async () => {
    const { agent } = payments;
    assert.deepEqual((await agent.get('/api/assumptions')).body, []);
    assert.deepEqual((await agent.get('/api/decisions')).body, []);
    assert.equal((await agent.get('/api/overview')).body.assumptions.holding, 0);
    assert.equal((await agent.get(`/api/assumptions/${assumption._id}`)).status, 404);
    assert.equal((await agent.get(`/api/assumptions/${assumption._id}/impact`)).status, 404);
    assert.equal((await agent.get(`/api/decisions/${decision._id}`)).status, 404);
  });

  it('stops a team changing or deleting the records of another', async () => {
    const { agent, account } = payments;
    const own = await create(payments, '/api/assumptions', assumptionBody({ ownerId: account._id }));
    // A spare assumption nothing rests on, so a delete is not refused for being in use.
    const spare = await create(orders, '/api/assumptions', assumptionBody({ ownerId: orders.account._id }));
    const before = [await Assumption.findById(spare._id).lean(), await Decision.find().lean()];

    const attempts = [
      agent.put(`/api/assumptions/${spare._id}`).send(assumptionBody({ ownerId: account._id })),
      agent.post(`/api/assumptions/${spare._id}/checks`).send({ result: 'broke', note: 'Mine now' }),
      agent.delete(`/api/assumptions/${spare._id}`),
      agent.put(`/api/decisions/${decision._id}`)
        .send(decisionBody({ ownerId: account._id, assumptions: [own._id] })),
      agent.delete(`/api/decisions/${decision._id}`),
    ];
    for (const attempt of attempts) assert.equal((await attempt).status, 404);
    assert.deepEqual([await Assumption.findById(spare._id).lean(), await Decision.find().lean()], before);
  });

  it('does not say whether another team is using a record', async () => {
    const { agent } = payments;
    await create(orders, '/api/decisions', decisionBody({
      ownerId: orders.account._id, assumptions: [], dependsOn: [decision._id],
    }));
    assert.equal((await agent.delete(`/api/assumptions/${assumption._id}`)).status, 404);
    assert.equal((await agent.delete(`/api/decisions/${decision._id}`)).status, 404);
  });

  it('refuses links to the records of another team', async () => {
    const { agent, account } = payments;
    const response = await agent.post('/api/decisions').send(decisionBody({
      ownerId: account._id, assumptions: [assumption._id], dependsOn: [decision._id],
    }));
    assert.equal(response.status, 400);
    assert.deepEqual(
      response.body.error.details.map(({ field }) => field),
      ['assumptions', 'dependsOn'],
    );
  });

  it('only accepts a member of the team as the owner of a record', async () => {
    const response = await orders.agent
      .post('/api/assumptions')
      .send(assumptionBody({ ownerId: payments.account._id }));
    assert.equal(response.status, 400);
    assert.equal(response.body.error.details[0].field, 'ownerId');

    const update = await orders.agent
      .put(`/api/decisions/${decision._id}`)
      .send(decisionBody({ ownerId: payments.account._id, assumptions: [assumption._id] }));
    assert.equal(update.status, 400);
  });

  it('shows the current name of an owner, also after they leave', async () => {
    const rahul = await signUp({ name: 'Rahul' });
    await join(rahul, (await getTeam(orders)).inviteCode);
    const item = await create(orders, '/api/assumptions', assumptionBody({ ownerId: rahul.account._id }));
    assert.equal(item.owner, 'Rahul');
    assert.equal(item.ownerId, rahul.account._id);

    await rahul.agent.patch('/api/account').send({ name: 'Rahul Sen' });
    await rahul.agent.delete(`/api/team/members/${rahul.account._id}`);
    const { body } = await orders.agent.get(`/api/assumptions/${item._id}`);
    assert.equal(body.owner, 'Rahul Sen');
  });

  it('signs a check with the name of the person who made it', async () => {
    const { body } = await orders.agent
      .post(`/api/assumptions/${assumption._id}/checks`)
      .send({ result: 'broke', note: 'Peak reached 80', by: 'Someone else' });
    assert.equal(body.checks[0].by, 'Asha');
  });
});
