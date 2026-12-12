import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { clearAccounts, closeTestDatabase, openTestDatabase, signUpBody } from './helpers.js';

/** Real HTTP, because an event stream stays open and supertest waits for the end. */
describe('live team updates', () => {
  let server;
  let base;

  const signUp = async (name) => {
    const response = await fetch(`${base}/api/account`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(signUpBody({ name })),
    });
    assert.equal(response.status, 201);
    return response.headers.get('set-cookie').split(';')[0];
  };
  const send = (cookie, method, path, body) =>
    fetch(`${base}/api${path}`, {
      method,
      headers: { cookie, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });

  /** Reads the stream until an event with this name arrives. */
  async function nextEvent(reader, wanted) {
    const decoder = new TextDecoder();
    let text = '';
    const deadline = setTimeout(() => reader.cancel(), 3000);
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) throw new Error(`No ${wanted} event arrived`);
        text += decoder.decode(value);
        const match = new RegExp(`event: ${wanted}\\ndata: (.*)\\n\\n`).exec(text);
        if (match) return JSON.parse(match[1]);
      }
    } finally {
      clearTimeout(deadline);
    }
  }

  before(async () => {
    await openTestDatabase('team_events');
    await clearAccounts();
    server = createApp().listen(0);
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(async () => {
    server.closeAllConnections();
    server.close();
    await closeTestDatabase();
  });

  it('tells members who are watching when someone joins or leaves', async () => {
    const asha = await signUp('Asha');
    await send(asha, 'POST', '/team', { name: 'Orders' });
    const { inviteCode } = await (await send(asha, 'GET', '/team')).json();

    const stream = await send(asha, 'GET', '/team/events');
    assert.equal(stream.status, 200);
    assert.match(stream.headers.get('content-type'), /text\/event-stream/);
    const reader = stream.body.getReader();

    const rahul = await signUp('Rahul');
    assert.equal((await send(rahul, 'POST', '/team/join', { code: inviteCode })).status, 200);
    assert.deepEqual(await nextEvent(reader, 'member-joined'), { name: 'Rahul' });

    const { members } = await (await send(asha, 'GET', '/team')).json();
    const rahulId = members.find(({ name }) => name === 'Rahul')._id;
    await send(rahul, 'DELETE', `/team/members/${rahulId}`);
    assert.deepEqual(await nextEvent(reader, 'member-left'), { name: 'Rahul', userId: rahulId });
    await reader.cancel();
  });

  it('stops telling someone about the team once they are out of it', async () => {
    const asha = await signUp('Asha');
    await send(asha, 'POST', '/team', { name: 'Billing' });
    const { inviteCode } = await (await send(asha, 'GET', '/team')).json();
    const rahul = await signUp('Rahul');
    await send(rahul, 'POST', '/team/join', { code: inviteCode });
    const { members } = await (await send(asha, 'GET', '/team')).json();
    const rahulId = members.find(({ name }) => name === 'Rahul')._id;

    const reader = (await send(rahul, 'GET', '/team/events')).body.getReader();
    await send(asha, 'DELETE', `/team/members/${rahulId}`);
    await nextEvent(reader, 'member-left');
    // Their stream ends, so they hear nothing more from a team they are no longer in.
    let stillOpen = false;
    const deadline = setTimeout(() => {
      stillOpen = true;
      reader.cancel();
    }, 3000);
    for (;;) {
      const { done } = await reader.read();
      if (done) break;
    }
    clearTimeout(deadline);
    assert.equal(stillOpen, false, 'The stream stayed open');
  });

  it('needs a team', async () => {
    const loner = await signUp('Meera');
    assert.equal((await send(loner, 'GET', '/team/events')).status, 403);
  });
});
