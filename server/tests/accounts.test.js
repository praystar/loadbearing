import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { Session } from '../src/models/Session.js';
import { User } from '../src/models/User.js';
import {
  browser, clearAccounts, closeTestDatabase, openTestDatabase, signUp, signUpBody,
} from './helpers.js';

const me = async (who) => (await who.get('/api/account')).status;
const logIn = (who, { email, password }) => who.post('/api/session').send({ email, password });

describe('signing up', () => {
  before(() => openTestDatabase('signup'));
  beforeEach(clearAccounts);
  after(closeTestDatabase);

  it('creates the account and signs the person in', async () => {
    const person = browser();
    const response = await person
      .post('/api/account')
      .send(signUpBody({ name: ' Asha Rao ', email: ' Asha@Example.com ' }));

    assert.equal(response.status, 201);
    const { _id, ...account } = response.body;
    assert.deepEqual(account, { name: 'Asha Rao', email: 'asha@example.com', team: null });
    assert.equal(await me(person), 200);
  });

  it('never stores or returns the password or the session token', async () => {
    const body = signUpBody();
    const response = await browser().post('/api/account').send(body);
    const token = /session=([^;]+)/.exec(response.headers['set-cookie'][0])[1];
    const stored = JSON.stringify([await User.find().lean(), await Session.find().lean()]);

    assert.ok(!stored.includes(body.password));
    assert.ok(!stored.includes(token));
    assert.ok(!/password|hash/i.test(JSON.stringify(response.body)));
  });

  it('keeps the session cookie away from scripts and other sites', async () => {
    const response = await browser().post('/api/account').send(signUpBody());
    const [cookie] = response.headers['set-cookie'];
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
  });

  it('names every invalid field', async () => {
    const response = await browser()
      .post('/api/account')
      .send({ name: '', email: 'not-an-email', password: 'short' });
    assert.equal(response.status, 400);
    assert.deepEqual(
      response.body.error.details.map(({ field }) => field),
      ['name', 'email', 'password'],
    );
  });

  it('allows one account per email, even when two requests arrive together', async () => {
    const body = signUpBody();
    const responses = await Promise.all([
      browser().post('/api/account').send(body),
      browser().post('/api/account').send({ ...body, email: body.email.toUpperCase() }),
    ]);
    assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
    assert.equal(responses.find(({ status }) => status === 409).body.error.code, 'EMAIL_TAKEN');
    assert.equal(await User.countDocuments(), 1);
  });
});

describe('logging in and out', () => {
  let body;

  before(() => openTestDatabase('login'));
  beforeEach(async () => {
    await clearAccounts();
    body = signUpBody();
    await signUp(body);
  });
  after(closeTestDatabase);

  it('logs in with the right password, whatever the case of the email', async () => {
    const person = browser();
    assert.equal(await me(person), 401);
    const response = await logIn(person, { ...body, email: body.email.toUpperCase() });
    assert.equal(response.status, 200);
    assert.equal(response.body.name, body.name);
    assert.equal(await me(person), 200);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await logIn(browser(), { ...body, password: 'not the password' });
    const unknown = await logIn(browser(), { ...body, email: 'nobody@example.com' });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.deepEqual(wrong.body, unknown.body);
  });

  it('does not accept a query object in place of a password or email', async () => {
    const response = await browser()
      .post('/api/session')
      .send({ email: { $ne: null }, password: { $ne: null } });
    assert.equal(response.status, 400);
  });

  it('ends the session on log out, so the old cookie stops working', async () => {
    const person = browser();
    const response = await logIn(person, body);
    const cookie = response.headers['set-cookie'][0].split(';')[0];

    assert.equal((await person.delete('/api/session')).status, 204);
    assert.equal(await me(person), 401);
    assert.equal((await browser().get('/api/account').set('Cookie', cookie)).status, 401);
  });

  it('rejects a session that has expired', async () => {
    const person = browser();
    await logIn(person, body);
    await Session.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    assert.equal(await me(person), 401);
  });

  it('rejects a made-up cookie', async () => {
    const response = await browser().get('/api/account').set('Cookie', 'session=made-up');
    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, 'NOT_SIGNED_IN');
  });
});

describe('the profile', () => {
  let body;
  let person;

  before(() => openTestDatabase('profile'));
  beforeEach(async () => {
    await clearAccounts();
    body = signUpBody();
    person = (await signUp(body)).agent;
  });
  after(closeTestDatabase);

  it('changes the name and nothing else', async () => {
    const response = await person
      .patch('/api/account')
      .send({ name: 'Asha Iyer', email: 'other@example.com' });
    assert.equal(response.status, 200);
    assert.equal(response.body.name, 'Asha Iyer');
    assert.equal((await User.findOne().lean()).email, body.email);
  });

  it('changes the password and signs out every other device', async () => {
    const otherDevice = browser();
    await logIn(otherDevice, body);
    const password = 'a completely new one';
    const response = await person
      .put('/api/account/password')
      .send({ currentPassword: body.password, password });

    assert.equal(response.status, 204);
    assert.equal(await me(person), 200);
    assert.equal(await me(otherDevice), 401);
    assert.equal((await logIn(browser(), body)).status, 401);
    assert.equal((await logIn(browser(), { ...body, password })).status, 200);
  });

  it('needs the current password to set a new one', async () => {
    const response = await person
      .put('/api/account/password')
      .send({ currentPassword: 'a wrong guess', password: 'a completely new one' });
    assert.equal(response.status, 400);
    assert.equal(response.body.error.details[0].field, 'currentPassword');
    assert.equal((await logIn(browser(), body)).status, 200);
  });
});
