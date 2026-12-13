import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { rank, words } from '../src/services/ai/retrieve.js';

const item = (text) => ({ text });

describe('words', () => {
  it('lowercases, splits on punctuation and drops short and common words', () => {
    assert.deepEqual([...words('Rotate the Payments API-key, and the DB!')], ['rotate', 'payments', 'api', 'key']);
  });
});

describe('rank', () => {
  const rotate = item('Rotate payments API key');
  const deploy = item('Deploy the website');
  const billing = item('Payments provider goes down');

  it('puts the item sharing the most words first and drops items sharing none', () => {
    assert.deepEqual(rank('payments api key expired', [deploy, billing, rotate]), [rotate, billing]);
  });

  it('keeps the original order when two items share as many words', () => {
    const a = item('payments one');
    const b = item('payments two');
    assert.deepEqual(rank('payments', [a, b]), [a, b]);
  });

  it('returns at most `limit` items', () => {
    const many = [1, 2, 3, 4, 5].map((n) => item(`payments ${n}`));
    assert.equal(rank('payments', many).length, 3);
    assert.equal(rank('payments', many, 2).length, 2);
  });

  it('ignores common words such as "the" and "and"', () => {
    assert.deepEqual(rank('the and', [deploy]), []);
  });

  it('returns nothing for an empty list', () => {
    assert.deepEqual(rank('payments', []), []);
  });
});
