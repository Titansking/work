import { describe, expect, it } from 'vitest';
import { validateClaims } from './claimValidator.js';

const facts = 'Family-run tea stall in Pune since 2015. Serves masala chai and snacks.';

describe('validateClaims', () => {
  it('passes plain copy grounded in the business facts', () => {
    const r = validateClaims('Hot masala chai and snacks, made by our family since 2015.', facts);
    expect(r.blocking).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it.each([
    ['We are the #1 tea stall in Pune!', 'superlative-rank'],
    ['The best in town, guaranteed.', 'best-claim'],
    ['Satisfaction guaranteed or money-back.', 'guarantee'],
    ['Our herbal chai cures colds.', 'medical'],
    ['100% organic ingredients', 'absolute-percent'],
  ])('blocks unsupported claim: %s', (text, rule) => {
    const r = validateClaims(text, facts);
    expect(r.blocking.map((i) => i.rule)).toContain(rule);
  });

  it('allows a claim that the business itself stated', () => {
    const r = validateClaims('100% vegetarian menu', 'Pure veg cafe. 100% vegetarian kitchen.');
    expect(r.blocking).toEqual([]);
  });

  it('warns on statistics not present in the facts', () => {
    const r = validateClaims('Loved by 5000 customers', facts);
    expect(r.warnings[0]?.rule).toBe('unverified-number');
  });
});
