import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { Equipment } from '../src/models/Equipment.js';
import { addEquipment, api, book, clearData, closeTestDatabase, openTestDatabase } from './helpers.js';

describe('equipment API', () => {
  before(() => openTestDatabase('equipment'));
  beforeEach(clearData);
  after(closeTestDatabase);

  it('creates equipment and stores it', async () => {
    const response = await api
      .post('/api/equipment')
      .send({ name: '  3D Printer ', category: 'Fabrication', location: 'Maker Room' });

    assert.equal(response.status, 201);
    const stored = await Equipment.findById(response.body._id).lean();
    assert.equal(stored.name, '3D Printer');
    assert.equal(stored.status, 'available');
  });

  it('names every invalid field', async () => {
    const response = await api.post('/api/equipment').send({ name: '  ', category: 'Toys' });

    assert.equal(response.status, 400);
    assert.deepEqual(
      response.body.error.details.map(({ field }) => field).sort(),
      ['category', 'location', 'name'],
    );
    assert.equal(await Equipment.countDocuments(), 0);
  });

  it('rejects a duplicate name that differs only in letter case', async () => {
    await addEquipment({ name: 'Oscilloscope' });
    const response = await api
      .post('/api/equipment')
      .send({ name: 'OSCILLOSCOPE', category: 'Electronics', location: 'Lab 9' });

    assert.equal(response.status, 409);
    assert.equal(response.body.error.code, 'NAME_TAKEN');
  });

  it('filters by category', async () => {
    await addEquipment({ name: 'Scope', category: 'Electronics' });
    await addEquipment({ name: 'Camera', category: 'Imaging' });

    const { body } = await api.get('/api/equipment').query({ category: 'Imaging' });
    assert.deepEqual(body.map(({ name }) => name), ['Camera']);
  });

  it('treats special characters in a search as plain text', async () => {
    await addEquipment({ name: 'Scope (100 MHz)' });
    await addEquipment({ name: 'Camera' });

    const literal = await api.get('/api/equipment').query({ search: '(100' });
    assert.deepEqual(literal.body.map(({ name }) => name), ['Scope (100 MHz)']);
    const wildcard = await api.get('/api/equipment').query({ search: '.*' });
    assert.deepEqual(wildcard.body, []);
  });

  it('updates equipment', async () => {
    const { _id } = await addEquipment();
    const response = await api
      .put(`/api/equipment/${_id}`)
      .send({ name: 'Scope', category: 'Electronics', location: 'Lab 5', status: 'maintenance' });

    assert.equal(response.status, 200);
    assert.equal(response.body.location, 'Lab 5');
    assert.equal((await Equipment.findById(_id)).status, 'maintenance');
  });

  it('deletes unused equipment', async () => {
    const { _id } = await addEquipment();
    assert.equal((await api.delete(`/api/equipment/${_id}`)).status, 204);
    assert.equal((await api.get(`/api/equipment/${_id}`)).status, 404);
  });

  it('keeps equipment that has booking history', async () => {
    const equipment = await addEquipment();
    await book(equipment);

    const response = await api.delete(`/api/equipment/${equipment._id}`);
    assert.equal(response.status, 409);
    assert.equal(response.body.error.code, 'HAS_BOOKINGS');
    assert.ok(await Equipment.exists({ _id: equipment._id }));
  });
});

describe('error responses', () => {
  before(() => openTestDatabase('errors'));
  after(closeTestDatabase);

  it('returns 400 for a malformed id', async () => {
    assert.equal((await api.get('/api/equipment/nope')).status, 400);
  });

  it('returns 404 for an unknown route', async () => {
    const response = await api.get('/api/nope');
    assert.equal(response.status, 404);
    assert.equal(response.body.error.code, 'NOT_FOUND');
  });

  it('returns 400 for broken JSON', async () => {
    const response = await api
      .post('/api/equipment')
      .set('Content-Type', 'application/json')
      .send('{"name":');
    assert.equal(response.status, 400);
    assert.equal(response.body.error.message, 'Request body is not valid JSON');
  });
});
