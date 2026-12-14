import { describe, expect, it } from 'vitest';
import { verdictLine, verdictShort } from './wording';

describe('verdictLine', () => {
  it('says beat only when the portfolio is up', () => {
    expect(verdictLine(12, ['Bitcoin'], ['gold', 'the S&P 500'])).toBe('You beat Bitcoin, but trailed gold and the S&P 500.');
    expect(verdictLine(4, ['gold', 'Bitcoin', 'the S&P 500'], [])).toBe('You beat gold, Bitcoin and the S&P 500.');
  });
  it('says lost less when the portfolio is down', () => {
    expect(verdictLine(-35, ['Bitcoin'], ['gold', 'the S&P 500'])).toBe('You lost less than Bitcoin, but gold and the S&P 500 held up better.');
    expect(verdictLine(-35, ['Bitcoin'], [], 'It')).toBe('It lost less than Bitcoin.');
    expect(verdictLine(-35, [], ['gold', 'Bitcoin', 'Nvidia'])).toBe('Gold, Bitcoin and Nvidia all held up better over the same period.');
  });
  it('is empty with nothing to compare', () => {
    expect(verdictLine(5, [], [])).toBe('');
  });
});

describe('verdictShort', () => {
  it('follows the sign', () => {
    expect(verdictShort(3, ['gold'], ['Bitcoin'])).toBe('Beat gold');
    expect(verdictShort(-3, ['Bitcoin'], ['gold'])).toBe('Lost less than Bitcoin');
    expect(verdictShort(-3, [], ['gold', 'Bitcoin', 'the S&P 500'])).toBe('Trailed all three');
  });
});
