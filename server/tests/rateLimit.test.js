import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import request from 'supertest';
import { errorHandler } from '../src/middleware/errors.js';
import { rateLimit } from '../src/middleware/rateLimit.js';
import { browser, closeTestDatabase, openTestDatabase, signUp, signUpBody } from './helpers.js';

/** A tiny app behind the limit, with a clock the test moves by hand. */
function limitedApp(options) {
  const clock = { now: 0 };
  const app = express();
  app.use(express.json());
  app.post('/try', rateLimit({ now: () => clock.now, ...options }), (req, res) => {
    res.status(req.body.ok ? 200 : 401).end();
  });
  app.use(errorHandler);
  return { app, clock };
}

describe('rateLimit middleware', () => {
  it('turns requests away with 429 once the limit is used up, and says when to come back', async () => {
    const { app } = limitedApp({ limit: 2, windowMs: 60_000 });
    await request(app).post('/try').send({}).expect(401);
    await request(app).post('/try').send({}).expect(401);

    const blocked = await request(app).post('/try').send({}).expect(429);
    assert.equal(blocked.body.error.code, 'TOO_MANY_ATTEMPTS');
    assert.equal(blocked.headers['retry-after'], '60');
  });

  it('lets requests through again once the window has passed', async () => {
    const { app, clock } = limitedApp({ limit: 1, windowMs: 60_000 });
    await request(app).post('/try').send({}).expect(401);
    await request(app).post('/try').send({}).expect(429);

    clock.now = 60_000;
    await request(app).post('/try').send({}).expect(401);
  });

  it('only counts failed requests when asked to', async () => {
    const { app } = limitedApp({ limit: 1, windowMs: 60_000, failuresOnly: true });
    for (let i = 0; i < 3; i += 1) await request(app).post('/try').send({ ok: true }).expect(200);
    await request(app).post('/try').send({}).expect(401);
    await request(app).post('/try').send({ ok: true }).expect(429);
  });

  it('keeps a separate count for each key', async () => {
    const { app } = limitedApp({ limit: 1, windowMs: 60_000, key: (req) => req.body.who });
    await request(app).post('/try').send({ who: 'a' }).expect(401);
    await request(app).post('/try').send({ who: 'a' }).expect(429);
    await request(app).post('/try').send({ who: 'b' }).expect(401);
  });
});

describe('Logging in', () => {
  before(() => openTestDatabase('rate_limit'));
  after(closeTestDatabase);

  const logIn = (body) => browser().post('/api/session').send(body);

  it('stops accepting passwords for an email after 10 wrong ones, even the right one', async () => {
    const body = signUpBody();
    await signUp(body);
    for (let i = 0; i < 10; i += 1) {
      await logIn({ email: body.email, password: 'a wrong guess' }).expect(401);
    }

    const blocked = await logIn({ email: body.email, password: body.password }).expect(429);
    assert.equal(blocked.body.error.code, 'TOO_MANY_ATTEMPTS');
    assert.ok(Number(blocked.headers['retry-after']) > 0);
  });

  it('counts the email the same way whatever its case or spaces', async () => {
    const body = signUpBody();
    await signUp(body);
    for (let i = 0; i < 10; i += 1) {
      const email = i % 2 ? body.email.toUpperCase() : ` ${body.email} `;
      await logIn({ email, password: 'a wrong guess' });
    }
    await logIn({ email: body.email, password: body.password }).expect(429);
  });

  it('does not lock anyone else out', async () => {
    const guessed = signUpBody();
    const other = signUpBody();
    await signUp(guessed);
    await signUp(other);
    for (let i = 0; i < 10; i += 1) await logIn({ email: guessed.email, password: 'a wrong guess' });

    await logIn({ email: other.email, password: other.password }).expect(200);
  });

  it('does not count logins that work', async () => {
    const body = signUpBody();
    await signUp(body);
    for (let i = 0; i < 12; i += 1) await logIn({ email: body.email, password: body.password }).expect(200);
  });
});
