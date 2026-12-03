import { matchPolicy } from './matching';
import type { AllowsResult, MatchOptions } from './matching';
import { z } from 'zod';
import { NONCE } from './keywords';
import {
  baseDirectives,
  policyConfigSchema,
  resourceDirectives,
  ruleSetSchema,
} from './schemas';
import type {
  NormalizedPolicyConfig,
  PolicyConfig,
  RuleSet,
  RuleSetInput,
  SourceEntry,
} from './schemas';

/** Reject literal risky strings in input lists while allowing annotated source objects.
 * Dynamic strings remain subject to runtime Zod validation. */
export type RequireRiskReasons<T> = T extends { source: string }
  ? T
  : T extends string
    ? Lowercase<T> extends
        "'unsafe-inline'" | "'unsafe-eval'" | "'unsafe-hashes'"
      ? never
      : T
    : T extends object
      ? {
          [K in keyof T]: K extends
            | 'name'
            | 'purpose'
            | 'owner'
            | 'docs'
            | 'tags'
            | 'reviewBy'
            | 'enabled'
            | 'reporting'
            ? T[K]
            : RequireRiskReasons<T[K]>;
        }
      : T;

export interface ExplainRow {
  directive: string;
  source: string;
  ruleSet: string;
  reason?: string;
}
export interface HeaderOptions {
  nonce?: string;
  pretty?: boolean;
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
/** Validate and freeze a rule set. */
export function defineRuleSet<const T extends RuleSetInput>(
  input: T & RequireRiskReasons<T>,
): RuleSet {
  const parsed = ruleSetSchema.safeParse(input);
  if (!parsed.success) {
    const name = typeof input?.name === 'string' ? input.name : '<unnamed>';
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
      .join('; ');
    throw new z.ZodError(
      parsed.error.issues.map((issue) => ({
        ...issue,
        message: `RuleSet "${name}" - ${detail}`,
      })),
    );
  }
  return freeze(parsed.data);
}
function entryValue(entry: SourceEntry): string {
  return typeof entry === 'string' ? entry : entry.source;
}
function entryReason(entry: SourceEntry): string | undefined {
  return typeof entry === 'string' ? undefined : entry.reason;
}
/** Immutable CSP configuration and its deterministic merged representation. */
export class Policy {
  readonly config: NormalizedPolicyConfig;
  constructor(input: PolicyConfig) {
    const result = policyConfigSchema.safeParse(input);
    if (!result.success) {
      throw new z.ZodError(
        result.error.issues.map((issue) => {
          const index =
            issue.path[0] === 'ruleSets' && typeof issue.path[1] === 'number'
              ? issue.path[1]
              : undefined;
          const name =
            index === undefined ? undefined : input.ruleSets?.[index]?.name;
          return name
            ? {
                ...issue,
                message: `RuleSet "${name}" - ${issue.path.slice(2).join('.')}: ${issue.message}`,
              }
            : issue;
        }),
      );
    }
    const config = result.data;
    this.config = freeze(config);
    Object.freeze(this);
  }
  /** Sources and their contributing rule sets. Duplicate values retain all contributors. */
  explain(): ExplainRow[] {
    const rows: ExplainRow[] = [];
    const add = (
      directive: string,
      entries: SourceEntry[],
      ruleSet: string,
    ) => {
      for (const entry of entries) {
        const reason = entryReason(entry);
        rows.push({
          directive,
          source: entryValue(entry),
          ruleSet,
          ...(reason === undefined ? {} : { reason }),
        });
      }
    };
    const collect = (rules: Record<string, unknown>, name: string) => {
      for (const [key, value] of Object.entries(rules)) {
        if (key === 'directives' && value) {
          for (const [directive, entries] of Object.entries(
            value as Record<string, SourceEntry[]>,
          ))
            add(directive, entries, name);
        } else if (Array.isArray(value)) {
          const directive =
            (resourceDirectives as Record<string, string>)[key] ??
            (baseDirectives as Record<string, string>)[key];
          if (directive) add(directive, value as SourceEntry[], name);
        }
      }
    };
    collect(this.config.base, 'base');
    for (const set of this.config.ruleSets)
      if (set.enabled) collect(set.rules, set.name);
    return rows.sort(
      (a, b) =>
        a.directive.localeCompare(b.directive, 'en') ||
        a.source.localeCompare(b.source, 'en') ||
        a.ruleSet.localeCompare(b.ruleSet, 'en') ||
        (a.reason ?? '').localeCompare(b.reason ?? '', 'en'),
    );
  }
  /** Merged sources, deduplicated without changing path syntax. */
  toObject(): Record<string, string[]> {
    const map: Record<string, Set<string>> = Object.create(null) as Record<
      string,
      Set<string>
    >;
    for (const row of this.explain())
      (map[row.directive] ??= new Set()).add(row.source);
    if (this.config.base.upgradeInsecureRequests)
      map['upgrade-insecure-requests'] = new Set();
    if (this.config.reporting?.uri)
      map['report-uri'] = new Set([this.config.reporting.uri]);
    if (this.config.reporting?.to)
      map['report-to'] = new Set([this.config.reporting.to]);
    return Object.fromEntries(
      Object.entries(map)
        .sort(([a], [b]) => a.localeCompare(b, 'en'))
        .map(([key, values]) => [key, Array.from(values).sort()]),
    );
  }
  /** Evaluate a URL with explicit uncertainty when browser context is missing. */
  allows(
    directive: string,
    url: string,
    options: MatchOptions = {},
  ): AllowsResult & { contributors?: ExplainRow[] } {
    const result = matchPolicy(this.toObject(), directive, url, options);
    const contributors =
      result.matchedSource && result.effectiveDirective
        ? this.explain().filter(
            (row) =>
              row.directive === result.effectiveDirective &&
              row.source === result.matchedSource,
          )
        : [];
    return contributors.length ? { ...result, contributors } : result;
  }
  /** Render a header value. Pretty output is for display only and is not a valid HTTP header value. */
  toHeader(options: HeaderOptions = {}): string {
    const directives = this.toObject();
    const hasNonce = Object.values(directives).some((sources) =>
      sources.includes(NONCE),
    );
    if (
      hasNonce &&
      (!options.nonce || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(options.nonce))
    )
      throw new Error('A valid base64 nonce is required');
    return Object.entries(directives)
      .map(([directive, values]) => {
        const rendered = values.map((value) =>
          value === NONCE ? `'nonce-${options.nonce}'` : value,
        );
        return directive + (rendered.length ? ` ${rendered.join(' ')}` : '');
      })
      .join(options.pretty ? ';\n' : '; ');
  }
  /** Add one or several rule sets in a single validated, immutable update. */
  withRuleSet<const T extends readonly RuleSetInput[]>(
    ruleSets: T & (T extends RequireRiskReasons<T> ? unknown : never),
  ): Policy;
  withRuleSet<const T extends RuleSetInput>(
    ruleSet: T & RequireRiskReasons<T>,
  ): Policy;
  withRuleSet(ruleSets: RuleSetInput | readonly RuleSetInput[]): Policy {
    const additions: readonly RuleSetInput[] = Array.isArray(ruleSets)
      ? ruleSets
      : [ruleSets as RuleSetInput];
    return new Policy({
      ...this.config,
      ruleSets: [...this.config.ruleSets, ...additions],
    });
  }
  without(name: string): Policy {
    return new Policy({
      ...this.config,
      ruleSets: this.config.ruleSets.filter((set) => set.name !== name),
    });
  }
}
/** Validate and construct a policy. */
export function definePolicy<const T extends PolicyConfig>(
  input: T & RequireRiskReasons<T>,
): Policy {
  return new Policy(input);
}
