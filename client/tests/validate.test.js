import { describe, expect, test } from 'vitest';
import { localDate } from '../src/utils/dates.js';
import { validateAssumption, validateCheck, validateDecision } from '../src/utils/validate.js';

describe('assumptions', () => {
  const valid = { statement: 'Traffic stays low', signpost: 'Peak', owner: 'Asha', reviewBy: '2027-01-01' };

  test('accepts complete input', () => expect(validateAssumption(valid)).toEqual({}));
  test('reports every empty field, counting spaces as empty', () => {
    const empty = { statement: '  ', signpost: '', owner: '', reviewBy: '' };
    expect(Object.keys(validateAssumption(empty))).toEqual(['statement', 'signpost', 'owner', 'reviewBy']);
  });
  test('allows exactly 200 characters and rejects 201', () => {
    expect(validateAssumption({ ...valid, statement: 'a'.repeat(200) })).toEqual({});
    expect(validateAssumption({ ...valid, statement: 'a'.repeat(201) })).toHaveProperty('statement');
  });
});

describe('decisions', () => {
  const valid = { title: 'One server', choice: 'Simple', owner: 'Rahul', assumptions: ['a'], dependsOn: [] };

  test('needs an assumption or an earlier decision', () => {
    expect(validateDecision(valid)).toEqual({});
    expect(validateDecision({ ...valid, assumptions: [], dependsOn: ['d'] })).toEqual({});
    expect(validateDecision({ ...valid, assumptions: [] })).toHaveProperty('assumptions');
  });
});

describe('checks', () => {
  const held = { result: 'held', note: 'Peak was 22', by: 'Asha', reviewBy: '2026-12-10' };

  test('a held check can be reviewed today but not yesterday', () => {
    expect(validateCheck(held, '2026-12-10')).toEqual({});
    expect(validateCheck(held, '2026-12-11')).toHaveProperty('reviewBy');
  });
  test('a broken check needs no review date', () => {
    expect(validateCheck({ ...held, result: 'broke', reviewBy: '' }, '2026-12-10')).toEqual({});
  });
});

test('local dates roll over months and years', () => {
  expect(localDate(1, new Date(2026, 11, 31, 23, 59))).toBe('2027-01-01');
  expect(localDate(0, new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
});
