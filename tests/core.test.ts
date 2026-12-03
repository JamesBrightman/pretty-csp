import { describe, expect, it } from 'vitest';
import { definePolicy, defineRuleSet } from '../src/core';
import {
  generateNonce,
  SELF,
  NONE,
  NONCE,
  STRICT_DYNAMIC,
  cspHash,
} from '../src/keywords';
import {
  policyConfigSchema,
  ruleSetSchema,
  sourceEntrySchema,
} from '../src/schemas';

describe('schemas', () => {
  it.each(['report-only', 'enforce'])(
    'rejects the removed delivery mode %s',
    (mode) => {
      expect(policyConfigSchema.safeParse({ mode }).success).toBe(false);
    },
  );
  it('accepts documented rule sets and provides defaults', () => {
    const rule = defineRuleSet({
      name: 'Analytics',
      purpose: 'Measure visits',
      rules: { connect: ['https://example.com'] },
    });
    expect(rule.enabled).toBe(true);
    expect(Object.isFrozen(rule.rules.connect)).toBe(true);
  });
  it.each([
    { name: '', purpose: 'p', rules: { scripts: [SELF] } },
    { name: 'x', purpose: '', rules: { scripts: [SELF] } },
    { name: 'x', purpose: 'p', rules: {} },
    { name: 'x', purpose: 'p', rules: { scripts: [] } },
    { name: 'x', purpose: 'p', rules: { scripts: ['https//bad.example'] } },
    { name: 'x', purpose: 'p', rules: { baseUri: [SELF] } },
    {
      name: 'x',
      purpose: 'p',
      reviewBy: '2027-02-31',
      rules: { scripts: [SELF] },
    },
  ])('rejects malformed rule set %#', (input) => {
    expect(ruleSetSchema.safeParse(input).success).toBe(false);
  });
  it.each(["'unsafe-inline'", "'unsafe-eval'", "'unsafe-hashes'"])(
    'requires reasons for %s',
    (source) => {
      expect(sourceEntrySchema.safeParse(source).success).toBe(false);
      expect(sourceEntrySchema.safeParse({ source, reason: ' ' }).success).toBe(
        false,
      );
      expect(
        sourceEntrySchema.safeParse({ source, reason: 'Legacy integration' })
          .success,
      ).toBe(true);
    },
  );
  it('rejects unknown or non-source raw directives', () => {
    expect(
      policyConfigSchema.safeParse({
        base: { directives: { sandbox: ['allow-scripts'] } },
      }).success,
    ).toBe(false);
    expect(
      policyConfigSchema.safeParse({
        base: { directives: { 'future-directive': ['one'] } },
      }).success,
    ).toBe(false);
    expect(
      policyConfigSchema.safeParse({
        base: { directives: { 'script-src-elem': [SELF] } },
      }).success,
    ).toBe(true);
  });
  it('rejects unsafe input and duplicate names with paths', () => {
    expect(() =>
      defineRuleSet({
        name: 'Broken',
        purpose: 'p',
        rules: { connect: ['bad; injected'] },
      }),
    ).toThrow(/Broken.*rules.connect.0/);
    const r = {
      name: 'Same',
      purpose: 'p',
      rules: { connect: [SELF] },
    };
    expect(policyConfigSchema.safeParse({ ruleSets: [r, r] }).success).toBe(
      false,
    );
    expect(() =>
      definePolicy({
        ruleSets: [
          {
            ...r,
            rules: { directives: { 'base-uri': [SELF] } },
          },
        ],
      }),
    ).toThrow(/Base-only/);
  });
});

describe('policy', () => {
  const first = {
    name: 'First',
    purpose: 'A',
    rules: {
      scripts: ['https://cdn.example/assets/', 'https://cdn.example/assets'],
    },
  };
  const second = {
    name: 'Second',
    purpose: 'B',
    rules: {
      scripts: [{ source: 'https://cdn.example/assets', reason: 'Shared' }],
    },
  };
  it('deduplicates rendered sources but retains all provenance and path semantics', () => {
    const policy = definePolicy({
      base: { default: [SELF] },
      ruleSets: [second, first],
    });
    expect(policy.toObject()['script-src']).toEqual([
      'https://cdn.example/assets',
      'https://cdn.example/assets/',
    ]);
    expect(
      policy
        .explain()
        .filter((row) => row.source === 'https://cdn.example/assets'),
    ).toHaveLength(2);
    expect(policy.toHeader()).toContain('https://cdn.example/assets/');
    expect(policy.toHeader()).not.toContain('\n');
    expect(policy.toHeader({ pretty: true })).toContain(';\n');
    expect(
      definePolicy({
        base: { default: [SELF] },
        ruleSets: [first, second],
      }).toHeader(),
    ).toBe(policy.toHeader());
  });
  it('keeps modifications immutable and skips disabled sets', () => {
    const initial = definePolicy({
      ruleSets: [first, { ...second, enabled: false }],
    });
    const next = initial
      .without('First')
      .withRuleSet({ ...second, name: 'Third', enabled: true });
    expect(initial.explain().some((row) => row.ruleSet === 'First')).toBe(true);
    expect(initial.explain().some((row) => row.ruleSet === 'Second')).toBe(
      false,
    );
    expect(next.explain().some((row) => row.ruleSet === 'Third')).toBe(true);
    expect(Object.isFrozen(initial.config)).toBe(true);
  });
  it('adds multiple rule sets without mutating the policy or retaining the input array', () => {
    const initial = definePolicy({ base: { default: [SELF] } });
    const additions = [first, second];
    const combined = initial.withRuleSet(additions);
    additions.pop();
    expect(combined.toHeader()).toBe(
      initial.withRuleSet(first).withRuleSet(second).toHeader(),
    );
    expect(combined.config.ruleSets.map((ruleSet) => ruleSet.name)).toEqual([
      'First',
      'Second',
    ]);
    expect(
      combined
        .explain()
        .filter((row) => row.source === 'https://cdn.example/assets'),
    ).toHaveLength(2);
    expect(initial.config.ruleSets).toHaveLength(0);
    expect(initial.withRuleSet([]).toHeader()).toBe(initial.toHeader());
  });
  it('rejects invalid batches atomically and keeps disabled rule sets inactive', () => {
    const initial = definePolicy({ ruleSets: [first] });
    expect(() => initial.withRuleSet([second, first])).toThrow(
      /Duplicate rule set name/,
    );
    expect(() => initial.withRuleSet([second, second])).toThrow(
      /Duplicate rule set name/,
    );
    expect(() =>
      initial.withRuleSet([
        second,
        {
          name: 'Invalid',
          purpose: 'test',
          rules: { scripts: ['bad; injected'] },
        },
      ]),
    ).toThrow(/Invalid/);
    expect(initial.config.ruleSets.map((ruleSet) => ruleSet.name)).toEqual([
      'First',
    ]);
    const scripts: string[] = ["'unsafe-inline'"];
    expect(() =>
      initial.withRuleSet([
        { name: 'Unsafe', purpose: 'test', rules: { scripts } },
      ]),
    ).toThrow(/Unsafe/);
    const combined = initial.withRuleSet([{ ...second, enabled: false }]);
    expect(combined.config.ruleSets).toHaveLength(2);
    expect(combined.toHeader()).toBe(initial.toHeader());
  });
  it('requires a valid nonce and preserves response header directives', () => {
    const p = definePolicy({
      base: {
        scripts: [SELF, NONCE],
        frameAncestors: [NONE],
        upgradeInsecureRequests: true,
      },
      reporting: { uri: 'https://report.example/csp', to: 'csp' },
    });
    expect(() => p.toHeader()).toThrow(/nonce/);
    expect(() => p.toHeader({ nonce: 'bad\r\nX: value' })).toThrow(/nonce/);
    expect(p.toHeader({ nonce: 'YWJjZA==' })).toContain("'nonce-YWJjZA=='");
    expect(p.toHeader({ nonce: 'YWJjZA==' })).toContain(
      "frame-ancestors 'none'",
    );
    expect(p.toHeader({ nonce: 'YWJjZA==' })).toContain(
      'report-uri https://report.example/csp',
    );
    expect(p.toHeader({ nonce: 'YWJjZA==' })).toContain('report-to csp');
  });
  it('generates base64 nonces from cryptographic randomness', () => {
    expect(generateNonce()).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(generateNonce()).not.toBe(generateNonce());
  });
  it('rejects injected report configuration and accepts useful CSP expressions', () => {
    expect(() =>
      definePolicy({ reporting: { to: 'endpoint;injected' } }),
    ).toThrow();
    for (const source of [
      SELF,
      NONCE,
      STRICT_DYNAMIC,
      'data:',
      'https://*.example.com:443/path/',
      cspHash('sha256', 'YWJj'),
    ]) {
      expect(sourceEntrySchema.safeParse(source).success).toBe(true);
    }
  });
});
