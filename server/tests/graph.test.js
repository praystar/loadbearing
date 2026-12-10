import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assumptionState, decisionHealth, findImpact, wouldCreateCycle } from '../src/domain/graph.js';

const decision = (id, { assumptions = [], dependsOn = [], status = 'active' } = {}) => ({
  _id: id,
  assumptions,
  dependsOn,
  status,
});
const summary = (impact) => impact.map(({ decision: { _id }, path }) => [_id, path.join(' > ')]);

describe('findImpact', () => {
  it('finds decisions that rest directly on the assumption', () => {
    const decisions = [decision('a', { assumptions: ['x'] }), decision('b', { assumptions: ['y'] })];
    assert.deepEqual(summary(findImpact('x', decisions)), [['a', 'a']]);
  });

  it('follows dependent decisions and gives the path to each', () => {
    const decisions = [
      decision('c', { dependsOn: ['b'] }),
      decision('b', { dependsOn: ['a'] }),
      decision('a', { assumptions: ['x'] }),
    ];
    assert.deepEqual(summary(findImpact('x', decisions)), [
      ['a', 'a'],
      ['b', 'a > b'],
      ['c', 'a > b > c'],
    ]);
  });

  it('lists a decision once, by its shortest path', () => {
    const decisions = [
      decision('a', { assumptions: ['x'] }),
      decision('b', { dependsOn: ['a'] }),
      decision('c', { dependsOn: ['b', 'a'] }),
    ];
    assert.deepEqual(summary(findImpact('x', decisions)).at(-1), ['c', 'a > c']);
  });

  it('stops at superseded decisions', () => {
    const decisions = [
      decision('a', { assumptions: ['x'], status: 'superseded' }),
      decision('b', { dependsOn: ['a'] }),
    ];
    assert.deepEqual(findImpact('x', decisions), []);
  });

  it('finishes even if stored data contains a loop', () => {
    const decisions = [
      decision('a', { assumptions: ['x'], dependsOn: ['b'] }),
      decision('b', { dependsOn: ['a'] }),
    ];
    assert.deepEqual(summary(findImpact('x', decisions)), [['a', 'a'], ['b', 'a > b']]);
  });

  it('compares ids by value, as MongoDB ids are objects', () => {
    const id = (value) => ({ toString: () => value });
    const decisions = [
      decision(id('a'), { assumptions: [id('x')] }),
      decision(id('b'), { dependsOn: [id('a')] }),
    ];
    assert.equal(findImpact(id('x'), decisions).length, 2);
  });
});

describe('wouldCreateCycle', () => {
  const decisions = [decision('a'), decision('b', { dependsOn: ['a'] }), decision('c', { dependsOn: ['b'] })];

  it('rejects a decision that depends on itself', () => {
    assert.equal(wouldCreateCycle('a', ['a'], decisions), true);
  });

  it('rejects a loop through other decisions', () => {
    assert.equal(wouldCreateCycle('a', ['c'], decisions), true);
  });

  it('allows two routes to the same decision', () => {
    assert.equal(wouldCreateCycle('c', ['a', 'b'], decisions), false);
  });
});

describe('assumptionState', () => {
  const today = '2026-12-10';

  it('is holding until its review date has passed', () => {
    assert.equal(assumptionState({ status: 'holding', reviewBy: today }, today), 'holding');
    assert.equal(assumptionState({ status: 'holding', reviewBy: '2026-12-09' }, today), 'overdue');
  });

  it('stays broken whatever the review date says', () => {
    assert.equal(assumptionState({ status: 'broken', reviewBy: '2026-12-09' }, today), 'broken');
  });
});

describe('decisionHealth', () => {
  const today = '2026-12-10';
  const assumptions = [
    { _id: 'fine', status: 'holding', reviewBy: '2027-01-01' },
    { _id: 'late', status: 'holding', reviewBy: '2026-12-01' },
    { _id: 'broken', status: 'broken', reviewBy: '2027-01-01' },
  ];

  it('is sound, unverified or at risk, with the worst state winning', () => {
    const decisions = [
      decision('a', { assumptions: ['fine'] }),
      decision('b', { assumptions: ['fine', 'late'] }),
      decision('c', { assumptions: ['late', 'broken'] }),
    ];
    const health = decisionHealth(decisions, assumptions, today);
    assert.deepEqual([health.get('a'), health.get('b'), health.get('c')], ['sound', 'unverified', 'at-risk']);
  });

  it('passes risk on to dependent decisions', () => {
    const decisions = [
      decision('b', { assumptions: ['fine'], dependsOn: ['a'] }),
      decision('a', { assumptions: ['broken'] }),
    ];
    assert.equal(decisionHealth(decisions, assumptions, today).get('b'), 'at-risk');
  });

  it('passes risk and overdue state through multiple dependent decisions', () => {
    const decisions = [
      decision('a', { assumptions: ['broken'] }),
      decision('b', { dependsOn: ['a'] }),
      decision('c', { dependsOn: ['b'] }),
      decision('d', { assumptions: ['late'] }),
      decision('e', { dependsOn: ['d'] }),
      decision('f', { dependsOn: ['e'] }),
    ];
    const health = decisionHealth(decisions, assumptions, today);
    assert.equal(health.get('c'), 'at-risk');
    assert.equal(health.get('f'), 'unverified');
  });

  it('gives superseded decisions no health', () => {
    const decisions = [decision('a', { assumptions: ['broken'], status: 'superseded' })];
    assert.equal(decisionHealth(decisions, assumptions, today).get('a'), undefined);
  });
});
