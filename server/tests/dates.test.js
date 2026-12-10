import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addDays, today } from '../src/utils/dates.js';

describe('dates', () => {
  it('uses the calendar date of the configured timezone', () => {
    const lateEveningUtc = new Date('2026-12-10T20:00:00Z');
    assert.equal(today(lateEveningUtc, 'Asia/Kolkata'), '2026-12-11');
    assert.equal(today(lateEveningUtc, 'UTC'), '2026-12-10');
  });

  it('crosses month and year ends', () => {
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.equal(addDays('2028-03-01', -1), '2028-02-29');
  });
});
