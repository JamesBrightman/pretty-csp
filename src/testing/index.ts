import { audit } from '../audit';
import type { Severity } from '../audit';
import type { Policy } from '../core';
import type { MatchOptions } from '../matching';

/** Matchers can be registered with either Jest's or Vitest's `expect.extend`. */
export const cspMatchers = {
  toAllow(
    policy: Policy,
    directive: string,
    url: string,
    options?: MatchOptions,
  ) {
    const result = policy.allows(directive, url, options);
    if (result.status === 'indeterminate')
      throw new Error(
        `Cannot assert ${directive} ${url}: indeterminate; ${result.reason ?? 'decision is indeterminate'}`,
      );
    return {
      pass: result.status === 'allowed',
      message: () =>
        `Expected ${directive} ${url} ${result.status === 'allowed' ? 'not ' : ''}to be allowed; decision: ${result.status}${result.reason ? ` (${result.reason})` : ''}`,
    };
  },
  toBlock(
    policy: Policy,
    directive: string,
    url: string,
    options?: MatchOptions,
  ) {
    const result = policy.allows(directive, url, options);
    if (result.status === 'indeterminate')
      throw new Error(
        `Cannot assert ${directive} ${url}: indeterminate; ${result.reason ?? 'decision is indeterminate'}`,
      );
    return {
      pass: result.status === 'blocked',
      message: () =>
        `Expected ${directive} ${url} ${result.status === 'blocked' ? 'not ' : ''}to be blocked; decision: ${result.status}${result.reason ? ` (${result.reason})` : ''}`,
    };
  },
  toMatchCspSnapshot(
    this: { equals(actual: unknown, expected: unknown): boolean },
    policy: Policy,
    expected: ReturnType<typeof cspSnapshot>,
  ) {
    const actual = cspSnapshot(policy);
    const pass = this.equals(actual, expected);
    return {
      pass,
      message: () =>
        pass
          ? 'Expected CSP snapshot to differ from the supplied snapshot'
          : 'CSP snapshot differs; review and update the committed snapshot',
    };
  },
  toPassAudit(policy: Policy, options: { maxSeverity?: Severity } = {}) {
    const ranks: Record<Severity, number> = {
      info: 0,
      low: 1,
      medium: 2,
      high: 3,
    };
    const threshold = ranks[options.maxSeverity ?? 'low'];
    const failing = audit(policy).filter(
      (finding) => ranks[finding.severity] > threshold,
    );
    return {
      pass: failing.length === 0,
      message: () =>
        failing.length
          ? `Expected CSP audit to have no findings above ${options.maxSeverity ?? 'low'}: ${failing.map((f) => `${f.ruleId} (${f.severity})`).join(', ')}`
          : 'Expected the CSP audit to exceed the permitted severity',
    };
  },
};

/** Assertion signatures for a test runner's TypeScript module augmentation. */
export type CspAssertions<Received = unknown> = {
  [Name in keyof typeof cspMatchers]: (
    ...args: (typeof cspMatchers)[Name] extends (
      policy: Policy,
      ...args: infer Arguments
    ) => unknown
      ? Arguments
      : never
  ) => Received extends Promise<unknown> ? Promise<void> : void;
};

/** Stable, provenance-aware input for a test runner's built-in snapshot matcher. */
export function cspSnapshot(policy: Policy): {
  schemaVersion: 2;
  directives: Record<string, string[]>;
  contributors: ReturnType<Policy['explain']>;
} {
  return {
    schemaVersion: 2,
    directives: policy.toObject(),
    contributors: policy.explain(),
  };
}
