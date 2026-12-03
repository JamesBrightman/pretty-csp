import { describe, expect, it } from 'vitest';
import { definePolicy } from '../core';
import { cspMatchers, cspSnapshot } from './index';

const policy = definePolicy({
  base: {
    default: ["'self'"],
    objects: ["'none'"],
    baseUri: ["'self'"],
    frameAncestors: ["'none'"],
  },
  ruleSets: [
    {
      name: 'API',
      purpose: 'Calls',
      owner: 'team',
      rules: { connect: ['https://api.example.com'] },
    },
  ],
});

describe('testing helpers', () => {
  it('distinguishes allowed, blocked, and indeterminate', () => {
    expect(
      cspMatchers.toAllow(policy, 'connect', 'https://api.example.com/x').pass,
    ).toBe(true);
    expect(
      cspMatchers.toBlock(policy, 'connect', 'https://other.example/x', {
        origin: 'https://site.example',
      }).pass,
    ).toBe(true);
    expect(() =>
      cspMatchers.toAllow(policy, 'images', 'https://site.example/x'),
    ).toThrow('indeterminate');
    expect(() =>
      cspMatchers.toBlock(policy, 'images', 'https://site.example/x'),
    ).toThrow('indeterminate');
  });
  it('provides meaningful failure messages', () => {
    expect(
      cspMatchers
        .toAllow(policy, 'connect', 'https://api.example.com/x')
        .message(),
    ).toContain('not to be allowed');
    expect(
      cspMatchers
        .toBlock(policy, 'connect', 'https://api.example.com/x')
        .message(),
    ).toContain('to be blocked');
    expect(cspMatchers.toPassAudit(policy).message()).toContain('exceed');
    expect(
      cspMatchers.toPassAudit(policy, { maxSeverity: 'info' }).message(),
    ).toContain('no-reporting');
  });
  it('matches snapshots and reports changes', () => {
    expect(
      cspMatchers.toMatchCspSnapshot.call(
        { equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
        policy,
        cspSnapshot(policy),
      ).pass,
    ).toBe(true);
    expect(
      cspMatchers.toMatchCspSnapshot
        .call({ equals: () => false }, policy, cspSnapshot(policy))
        .message(),
    ).toContain('differs');
  });
  it('uses severity thresholds', () => {
    expect(cspMatchers.toPassAudit(policy, { maxSeverity: 'low' }).pass).toBe(
      true,
    );
    expect(cspMatchers.toPassAudit(policy, { maxSeverity: 'info' }).pass).toBe(
      false,
    );
  });
  it('creates a deterministic snapshot retaining ownership', () => {
    const snapshot = cspSnapshot(policy);
    expect(snapshot.schemaVersion).toBe(2);
    expect(snapshot).not.toHaveProperty('mode');
    expect(snapshot.directives['connect-src']).toEqual([
      'https://api.example.com',
    ]);
    expect(snapshot.contributors).toContainEqual({
      directive: 'connect-src',
      source: 'https://api.example.com',
      ruleSet: 'API',
    });
    expect(cspSnapshot(policy)).toEqual(snapshot);
  });
});
