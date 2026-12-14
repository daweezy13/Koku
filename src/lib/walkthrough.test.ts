import { describe, expect, it } from 'vitest';
import { parseWalk, visit, walkComplete } from './walkthrough';

const TABS = ['overview', 'holdings', 'benchmarks', 'exits', 'leaderboard'];

describe('walkthrough', () => {
  it('starts fresh on missing or malformed data', () => {
    expect(parseWalk(null)).toEqual({ done: false, seen: [] });
    expect(parseWalk({ done: 'yes', seen: [1, 'exits'] })).toEqual({ done: false, seen: ['exits'] });
  });

  it('is complete only once every tab has been seen', () => {
    let w = parseWalk(null);
    for (const t of TABS.slice(0, 4)) w = visit(w, t);
    expect(walkComplete(w, TABS)).toBe(false);
    w = visit(w, 'leaderboard');
    expect(walkComplete(w, TABS)).toBe(true);
  });

  it('does not change a finished walk or record a tab twice', () => {
    const done = { done: true, seen: [] };
    expect(visit(done, 'exits')).toBe(done);
    const w = visit(parseWalk(null), 'exits');
    expect(visit(w, 'exits')).toBe(w);
  });
});
