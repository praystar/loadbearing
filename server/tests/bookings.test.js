import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { Booking } from '../src/models/Booking.js';
import {
  addEquipment,
  api,
  book,
  clearData,
  closeTestDatabase,
  daysFromToday,
  openTestDatabase,
  tomorrow,
} from './helpers.js';

describe('bookings API', () => {
  let equipment;

  before(() => openTestDatabase('bookings'));
  beforeEach(async () => {
    await clearData();
    equipment = await addEquipment();
  });
  after(closeTestDatabase);

  it('stores a booking as hourly slots', async () => {
    const response = await book(equipment, { startHour: 9, endHour: 12 });

    assert.equal(response.status, 201);
    assert.equal(response.body.equipment.name, 'Oscilloscope');
    const stored = await Booking.findById(response.body._id).lean();
    assert.deepEqual(stored.slots, [9, 10, 11]);
  });

  it('rejects an overlapping booking', async () => {
    await book(equipment, { startHour: 9, endHour: 11 });
    const response = await book(equipment, { startHour: 10, endHour: 12 });

    assert.equal(response.status, 409);
    assert.equal(response.body.error.code, 'SLOT_TAKEN');
  });

  it('allows back-to-back bookings', async () => {
    await book(equipment, { startHour: 9, endHour: 11 });
    assert.equal((await book(equipment, { startHour: 11, endHour: 12 })).status, 201);
  });

  it('allows the same hours on different equipment', async () => {
    const other = await addEquipment({ name: 'Camera', category: 'Imaging' });
    await book(equipment);
    assert.equal((await book(other)).status, 201);
  });

  it('accepts exactly one of 20 simultaneous requests for the same hour', async () => {
    const responses = await Promise.all(Array.from({ length: 20 }, () => book(equipment)));

    const statuses = responses.map(({ status }) => status);
    assert.equal(statuses.filter((status) => status === 201).length, 1);
    assert.equal(statuses.filter((status) => status === 409).length, 19);
    assert.equal(await Booking.countDocuments({ status: 'active' }), 1);
  });

  const invalidBookings = [
    ['an end before the start', { startHour: 12, endHour: 10 }],
    ['more than 4 hours', { startHour: 9, endHour: 14 }],
    ['hours before opening', { startHour: 7, endHour: 9 }],
    ['hours after closing', { startHour: 19, endHour: 21 }],
    ['a past date', { date: daysFromToday(-1) }],
    ['a date more than 30 days ahead', { date: daysFromToday(31) }],
    ['a blank name', { bookedBy: '   ' }],
  ];
  for (const [label, overrides] of invalidBookings) {
    it(`rejects ${label}`, async () => {
      assert.equal((await book(equipment, overrides)).status, 400);
      assert.equal(await Booking.countDocuments(), 0);
    });
  }

  it('accepts the last bookable day', async () => {
    assert.equal((await book(equipment, { date: daysFromToday(30) })).status, 201);
  });

  for (const status of ['maintenance', 'retired']) {
    it(`rejects equipment that is ${status}`, async () => {
      const item = await addEquipment({ name: 'Laser', status });
      const response = await book(item);
      assert.equal(response.status, 409);
      assert.equal(response.body.error.code, 'NOT_BOOKABLE');
    });
  }

  it('returns 404 for equipment that does not exist', async () => {
    assert.equal((await book({ _id: 'a'.repeat(24) })).status, 404);
  });

  it('frees the hours after a cancellation', async () => {
    const { body } = await book(equipment);
    const cancelled = await api.patch(`/api/bookings/${body._id}/cancel`);

    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.status, 'cancelled');
    assert.equal((await book(equipment)).status, 201);
  });

  it('cannot cancel the same booking twice', async () => {
    const { body } = await book(equipment);
    await api.patch(`/api/bookings/${body._id}/cancel`);
    const second = await api.patch(`/api/bookings/${body._id}/cancel`);
    assert.equal(second.body.error.code, 'ALREADY_CANCELLED');
  });

  it('cannot cancel a booking that has already started', async () => {
    const past = await Booking.create({
      equipment: equipment._id,
      date: daysFromToday(-1),
      slots: [9],
      bookedBy: 'Asha',
      purpose: 'Old booking',
    });
    const response = await api.patch(`/api/bookings/${past._id}/cancel`);
    assert.equal(response.body.error.code, 'ALREADY_STARTED');
  });

  it('shows which hours are free', async () => {
    await book(equipment, { startHour: 9, endHour: 11 });
    const { body } = await api
      .get(`/api/equipment/${equipment._id}/availability`)
      .query({ date: tomorrow });

    assert.equal(body.length, 12);
    assert.deepEqual(
      body.filter(({ state }) => state === 'booked').map(({ hour }) => hour),
      [9, 10],
    );
    assert.equal(body.find(({ hour }) => hour === 9).bookedBy, 'Asha');
  });

  it('rejects a date that does not exist', async () => {
    const response = await api
      .get(`/api/equipment/${equipment._id}/availability`)
      .query({ date: '2027-02-30' });
    assert.equal(response.status, 400);
  });

  it('marks earlier hours as past', async () => {
    const { body } = await api
      .get(`/api/equipment/${equipment._id}/availability`)
      .query({ date: daysFromToday(-1) });
    assert.ok(body.every(({ state }) => state === 'past'));
  });

  it('filters and pages the list', async () => {
    const first = await book(equipment, { startHour: 8, endHour: 9 });
    await book(equipment, { startHour: 9, endHour: 10 });
    await book(equipment, { startHour: 10, endHour: 11 });
    await api.patch(`/api/bookings/${first.body._id}/cancel`);

    const { body } = await api.get('/api/bookings').query({ status: 'active', limit: 1, page: 2 });
    assert.equal(body.total, 2);
    assert.equal(body.pages, 2);
    assert.deepEqual(body.items.map(({ slots }) => slots), [[9]]);
  });

  it('summarises usage on the dashboard', async () => {
    await addEquipment({ name: 'Laser', status: 'maintenance' });
    await book(equipment, { startHour: 9, endHour: 12 });
    const cancelled = await book(equipment, { startHour: 14, endHour: 15 });
    await api.patch(`/api/bookings/${cancelled.body._id}/cancel`);

    const { body } = await api.get('/api/dashboard');
    assert.deepEqual(body.equipment, { available: 1, maintenance: 1, retired: 0 });
    assert.equal(body.upcomingCount, 1);
    assert.deepEqual(
      body.topEquipment.map(({ name, hours }) => ({ name, hours })),
      [{ name: 'Oscilloscope', hours: 3 }],
    );
  });
});
