import { describe, expect, it } from 'vitest';
import {
  definePolicy,
  generateNonce,
  sourceExpressions,
  unsafeInline,
  unsafeEval,
  unsafeHashes,
  cspHash,
} from '../src/index';

describe('keyword helpers', () => {
  it('preserves explanations for all risky keyword helpers', () => {
    const policy = definePolicy({
      base: {
        scripts: [
          unsafeInline({ reason: 'legacy inline' }),
          unsafeEval({ reason: 'legacy eval' }),
          unsafeHashes({ reason: 'legacy handler' }),
        ],
      },
    });
    expect(policy.explain().map((row) => row.reason)).toEqual(
      expect.arrayContaining([
        'legacy inline',
        'legacy eval',
        'legacy handler',
      ]),
    );
    expect(() =>
      definePolicy({ base: { scripts: [unsafeEval({ reason: '  ' })] } }),
    ).toThrow();
  });
  it('renders a hash and a fresh generated nonce', () => {
    const hash = cspHash('sha256', 'YWJj');
    const first = generateNonce(),
      second = generateNonce();
    expect(first).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
    expect(second).not.toEqual(first);
    expect(
      definePolicy({
        base: { scripts: [hash, sourceExpressions.nonce] },
      }).toHeader({
        nonce: first,
      }),
    ).toContain(`'nonce-${first}'`);
  });
});
