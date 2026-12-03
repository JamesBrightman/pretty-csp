import { describe, expect, it } from 'vitest';
import { definePolicy } from '../src/core';
import { audit } from '../src/audit';

const base = {
  default: ["'self'"],
  objects: ["'none'"],
  baseUri: ["'self'"],
  frameAncestors: ["'none'"],
};
describe('audit', () => {
  it('identifies dangerous inline code with attribution and allows scoped suppression', () => {
    const policy = definePolicy({
      base,
      ruleSets: [
        {
          name: 'Example',
          purpose: 'Example',
          owner: 'web',
          rules: { scripts: [{ source: "'unsafe-inline'", reason: 'legacy' }] },
        },
      ],
    });
    expect(
      audit(policy).find((f) => f.ruleId === 'script-unsafe-inline'),
    ).toMatchObject({ severity: 'high', ruleSet: 'Example' });
    expect(
      audit(policy, {
        suppressions: [
          {
            ruleId: 'script-unsafe-inline',
            ruleSet: 'Example',
            reason: 'temporary',
          },
        ],
      }).some((f) => f.ruleId === 'script-unsafe-inline'),
    ).toBe(false);
    expect(() =>
      audit(policy, {
        suppressions: [
          { ruleId: 'script-unsafe-inline', ruleSet: 'Example', reason: '' },
        ],
      }),
    ).toThrow();
  });
  it('reports missing object and script restrictions and no fallback for base-uri', () => {
    const findings = audit(definePolicy({ base: { default: ["'self'"] } }));
    expect(findings.map((f) => f.ruleId)).toEqual(
      expect.arrayContaining([
        'missing-object-src',
        'missing-base-uri',
        'missing-frame-ancestors',
      ]),
    );
    const splitOnly = definePolicy({
      base: {
        directives: {
          'script-src-elem': ["'self'"],
          'script-src-attr': ["'none'"],
        },
      },
    });
    expect(
      audit(splitOnly).some((f) => f.ruleId === 'missing-script-src'),
    ).toBe(true);
  });
  it('flags broad wildcards and scheme-only navigation restrictions', () => {
    const policy = definePolicy({
      base: {
        scripts: ['https://*'],
        baseUri: ['https:'],
        frameAncestors: ['https://*'],
      },
    });
    expect(audit(policy).map((f) => f.ruleId)).toEqual(
      expect.arrayContaining([
        'script-wildcard',
        'missing-base-uri',
        'missing-frame-ancestors',
      ]),
    );
  });
  it('warns when a script allowlist includes known bypass-prone hosts', () => {
    const policy = definePolicy({
      base: { scripts: ['https://www.google.com'] },
    });
    expect(audit(policy)).toContainEqual(
      expect.objectContaining({
        ruleId: 'bypass-host',
        severity: 'medium',
        source: 'https://www.google.com',
      }),
    );
  });
  it('audits mixed-case unsafe keywords', () => {
    const policy = definePolicy({
      base: {
        scripts: [
          { source: "'UNSAFE-INLINE'", reason: 'legacy' },
          { source: "'Unsafe-Eval'", reason: 'legacy' },
        ],
      },
    });
    const ids = audit(policy).map((finding) => finding.ruleId);
    expect(ids).toContain('script-unsafe-inline');
    expect(ids).toContain('script-unsafe-eval');
  });
  it('does not flag inline when nonce is present and detects eval and insecure sources', () => {
    const policy = definePolicy({
      base: {
        ...base,
        scripts: [
          "'nonce-{nonce}'",
          { source: "'unsafe-inline'", reason: 'fallback' },
          { source: "'unsafe-eval'", reason: 'legacy' },
        ],
        connect: ['http://example.com'],
      },
    });
    const ids = audit(policy).map((f) => f.ruleId);
    expect(ids).not.toContain('script-unsafe-inline');
    expect(ids).toEqual(
      expect.arrayContaining(['script-unsafe-eval', 'insecure-scheme']),
    );
  });
  it('runs custom audit rules and reports missing owner and overdue review separately', () => {
    const policy = definePolicy({
      base,
      ruleSets: [
        {
          name: 'Old',
          purpose: 'legacy',
          reviewBy: '2020-01-01',
          rules: { images: ['https://example.com'] },
        },
      ],
    });
    const findings = audit(policy, {
      now: new Date('2026-01-01'),
      rules: [
        {
          id: 'custom',
          check: () => [
            {
              ruleId: 'custom',
              severity: 'info',
              message: 'notice',
              fix: 'review',
            },
          ],
        },
      ],
    });
    expect(
      findings.filter((f) => f.ruleId === 'ruleset-metadata'),
    ).toHaveLength(2);
    expect(findings.some((f) => f.ruleId === 'custom')).toBe(true);
  });
});
