import { describe, expect, it } from 'vitest';
import {
  definePolicy,
  generateNonce,
  SELF,
  NONE,
  NONCE,
  STRICT_DYNAMIC,
  REPORT_SAMPLE,
  WASM_UNSAFE_EVAL,
  unsafeInline,
  unsafeEval,
  unsafeHashes,
  cspHash,
} from '../src/index';

describe('keyword helpers', () => {
  it('renders named keyword exports with unchanged CSP values', () => {
    const policy = definePolicy({
      base: {
        images: [SELF],
        objects: [NONE],
        scripts: [NONCE, STRICT_DYNAMIC, REPORT_SAMPLE, WASM_UNSAFE_EVAL],
      },
    });
    expect(policy.toHeader({ nonce: 'YWJjZA==' })).toBe(
      "img-src 'self'; object-src 'none'; script-src 'nonce-YWJjZA==' 'report-sample' 'strict-dynamic' 'wasm-unsafe-eval'",
    );
  });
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
        base: { scripts: [hash, NONCE] },
      }).toHeader({
        nonce: first,
      }),
    ).toContain(`'nonce-${first}'`);
  });
});
