import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { Invitation } from '../src/models/Invitation.js';
import { useTransport } from '../src/services/mailer.js';
import { subscribe } from '../src/services/teamEvents.js';
import { maskEmail } from '../src/utils/maskEmail.js';
import { clearAccounts, closeTestDatabase, openTestDatabase, signUp, startTeam } from './helpers.js';

const getTeam = async ({ agent }) => (await agent.get('/api/team')).body;
const invite = (person, email) => person.agent.post('/api/team/invitations').send({ email });
const pending = async (person) => (await person.agent.get('/api/team/invitations')).body;
const join = (person, code) => person.agent.post('/api/team/join').send({ code });
const codeOf = (link) => link.split('/join/')[1];

describe('maskEmail', () => {
  it('keeps the first letter and the domain', () => {
    assert.equal(maskEmail('priya@gmail.com'), 'p…@gmail.com');
  });
});

describe('email invitations', () => {
  const mail = [];
  let mailFails = false;
  let owner;
  let member;

  before(async () => {
    await openTestDatabase('invitations');
    useTransport({
      sendMail: async (message) => {
        if (mailFails) throw new Error('mail server down');
        mail.push(message);
      },
    });
  });
  beforeEach(async () => {
    await clearAccounts();
    await Invitation.deleteMany({});
    mail.length = 0;
    mailFails = false;
    owner = await startTeam('Orders', { name: 'Asha', email: 'asha@example.com' });
    member = await signUp({ name: 'Rahul' });
    await join(member, (await getTeam(owner)).inviteCode);
  });
  after(async () => {
    useTransport(null);
    await closeTestDatabase();
  });

  describe('sending', () => {
    it('lets the owner invite by email and emails the link', async () => {
      const res = await invite(owner, 'priya@gmail.com');
      assert.equal(res.status, 201);
      assert.equal(res.body.emailed, true);
      assert.equal(res.body.invitation.email, 'priya@gmail.com');
      assert.match(res.body.link, /\/join\/[\w-]{20,}$/);
      assert.equal(mail.length, 1);
      assert.equal(mail[0].to, 'priya@gmail.com');
      assert.equal(mail[0].subject, 'Asha invited you to Orders on Loadbearing');
      assert.ok(mail[0].text.includes(res.body.link));
    });

    it('only lets the owner send, list or cancel', async () => {
      const { body } = await invite(owner, 'priya@gmail.com');
      const tries = [
        await invite(member, 'meera@gmail.com'),
        await member.agent.get('/api/team/invitations'),
        await member.agent.delete(`/api/team/invitations/${body.invitation._id}`),
      ];
      for (const res of tries) {
        assert.equal(res.status, 403);
        assert.equal(res.body.error.code, 'OWNER_ONLY');
      }
      assert.equal((await pending(owner)).length, 1);
    });

    it('replaces an earlier invitation to the same address', async () => {
      const first = await invite(owner, 'priya@gmail.com');
      const second = await invite(owner, 'Priya@Gmail.com');
      assert.equal(second.status, 201);
      assert.notEqual(second.body.link, first.body.link);
      assert.equal((await pending(owner)).length, 1);
      assert.equal((await join(await signUp({ email: 'priya@gmail.com' }), codeOf(first.body.link))).status, 404);
    });

    it('refuses someone already in the team', async () => {
      for (const email of ['asha@example.com', (await getTeam(member)).members[1].email]) {
        const res = await invite(owner, email);
        assert.equal(res.status, 409);
        assert.equal(res.body.error.code, 'ALREADY_MEMBER');
      }
      assert.equal(mail.length, 0);
    });

    it('still invites when the email cannot be sent', async () => {
      mailFails = true;
      const res = await invite(owner, 'priya@gmail.com');
      assert.equal(res.status, 201);
      assert.equal(res.body.emailed, false);
      assert.match(res.body.link, /\/join\//);
      assert.equal((await pending(owner)).length, 1);
    });

    it('rejects an address that is not an email', async () => {
      const res = await invite(owner, 'priya');
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'BAD_REQUEST');
    });

    it('lists pending invitations and cancels one', async () => {
      await invite(owner, 'priya@gmail.com');
      const [listed] = await pending(owner);
      assert.equal(listed.email, 'priya@gmail.com');
      assert.ok(listed.createdAt && listed.expiresAt);
      const days = (new Date(listed.expiresAt) - new Date(listed.createdAt)) / 86_400_000;
      assert.ok(Math.abs(days - 7) < 0.01);

      assert.equal((await owner.agent.delete(`/api/team/invitations/${listed._id}`)).status, 204);
      assert.deepEqual(await pending(owner), []);
      assert.equal((await owner.agent.delete(`/api/team/invitations/${listed._id}`)).status, 404);
    });

    it('hides the open invite link from members', async () => {
      assert.equal((await getTeam(member)).inviteCode, undefined);
      assert.ok((await getTeam(owner)).inviteCode);
    });
  });

  describe('accepting', () => {
    let link;
    beforeEach(async () => {
      ({ link } = (await invite(owner, 'priya@gmail.com')).body);
    });

    it('lets the invited person sign up and join', async () => {
      const shown = await member.agent.get(`/api/invites/${codeOf(link)}`);
      assert.deepEqual(shown.body, { team: 'Orders', email: 'p…@gmail.com' });

      const priya = await signUp({ name: 'Priya', email: 'priya@gmail.com' });
      const res = await join(priya, codeOf(link));
      assert.equal(res.status, 200);
      assert.deepEqual(res.body.members.map(({ name }) => name), ['Asha', 'Priya', 'Rahul']);
      assert.equal(await Invitation.countDocuments(), 0);
    });

    it('matches the address however it was typed', async () => {
      const { body } = await invite(owner, '  Meera@Gmail.COM ');
      const meera = await signUp({ email: 'meera@gmail.com' });
      assert.equal((await join(meera, codeOf(body.link))).status, 200);
    });

    it('refuses another account without showing the full address', async () => {
      const other = await signUp({ email: 'someone@example.com' });
      const res = await join(other, codeOf(link));
      assert.equal(res.status, 403);
      assert.equal(res.body.error.code, 'WRONG_ACCOUNT');
      assert.ok(res.body.error.message.includes('p…@gmail.com'));
      assert.ok(!res.body.error.message.includes('priya@gmail.com'));
      assert.equal(await Invitation.countDocuments(), 1);
    });

    it('works only once', async () => {
      const priya = await signUp({ email: 'priya@gmail.com' });
      assert.equal((await join(priya, codeOf(link))).status, 200);
      const { members } = await getTeam(owner);
      const priyaId = members.find(({ email }) => email === 'priya@gmail.com')._id;
      assert.equal((await priya.agent.delete(`/api/team/members/${priyaId}`)).status, 204);
      assert.equal((await join(priya, codeOf(link))).status, 404);
    });

    it('stops a cancelled invitation', async () => {
      const [listed] = await pending(owner);
      await owner.agent.delete(`/api/team/invitations/${listed._id}`);
      assert.equal((await member.agent.get(`/api/invites/${codeOf(link)}`)).status, 404);
      assert.equal((await join(await signUp({ email: 'priya@gmail.com' }), codeOf(link))).status, 404);
    });

    it('refuses an expired invitation', async () => {
      await Invitation.updateOne({}, { expiresAt: new Date(Date.now() - 1000) });
      assert.equal((await member.agent.get(`/api/invites/${codeOf(link)}`)).status, 404);
      assert.equal((await join(await signUp({ email: 'priya@gmail.com' }), codeOf(link))).status, 404);
    });

    it('keeps a person in one team', async () => {
      const other = await startTeam('Payments', { email: 'boss@example.com' });
      const second = (await invite(other, 'priya@gmail.com')).body;
      const priya = await signUp({ email: 'priya@gmail.com' });
      assert.equal((await join(priya, codeOf(link))).status, 200);

      const res = await join(priya, codeOf(second.link));
      assert.equal(res.status, 409);
      assert.equal(res.body.error.code, 'ALREADY_IN_TEAM');
      assert.equal((await pending(other)).length, 1);
    });

    it('tells the team when someone joins by invitation', async () => {
      const heard = [];
      const stop = subscribe((await getTeam(owner))._id, (event, data) => heard.push([event, data.name]));
      try {
        await join(await signUp({ name: 'Priya', email: 'priya@gmail.com' }), codeOf(link));
      } finally {
        stop();
      }
      assert.deepEqual(heard, [['member-joined', 'Priya']]);
    });
  });
});
