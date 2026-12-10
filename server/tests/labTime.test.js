import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addDays, isPastSlot, labNow } from '../src/utils/labTime.js';

describe('lab time', () => {
  it('uses the lab timezone, not the server timezone', () => {
    const lateEveningUtc = new Date('2026-12-31T20:00:00Z');
    assert.deepEqual(labNow(lateEveningUtc, 'Asia/Kolkata'), { date: '2027-01-01', hour: 1 });
  });

  it('crosses month and leap-year boundaries', () => {
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  });

  it('treats an hour that has started as past', () => {
    const now = { date: '2026-12-10', hour: 14 };
    assert.equal(isPastSlot('2026-12-10', 14, now), true);
    assert.equal(isPastSlot('2026-12-10', 15, now), false);
    assert.equal(isPastSlot('2026-12-11', 8, now), false);
  });
});
