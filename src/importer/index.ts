import { policyConfigSchema } from '../schemas';
/* eslint-disable no-control-regex -- reject unsafe header control characters. */
/** A parsed header is deliberately separate from a managed policy: unknown directives,
 * empty lists and repeated directives cannot safely be represented by all policy builders. */
export interface ImportedDirective {
  readonly name: string;
  readonly values: readonly string[];
  /** CSP ignores subsequent occurrences of a directive. They remain available for review. */
  readonly ignored: boolean;
}
export interface ImportedPolicy {
  readonly directives: readonly ImportedDirective[];
  readonly warnings: readonly string[];
}

/** Parse one CSP header without dropping unknown, empty or duplicate directives.
 * Throws on unsafe header characters and comma-separated policy lists rather than guessing.
 * This is a lossless token-level representation, not full CSP grammar validation.
 */
export function importHeader(header: string): ImportedPolicy {
  if (/[\x00-\x08\x0a-\x1f\x7f,]/.test(header))
    throw new Error(
      'Header contains a control character or multiple policies; import one policy at a time',
    );
  const seen = new Set<string>();
  const warnings: string[] = [];
  const directives: ImportedDirective[] = [];
  for (const segment of header.split(';')) {
    const trimmed = segment.trim();
    if (!trimmed) continue;
    const [rawName, ...values] = trimmed.split(/[ \t]+/);
    if (!rawName || !/^[a-zA-Z][a-zA-Z0-9-]*$/.test(rawName))
      throw new Error(`Invalid directive name: ${rawName ?? ''}`);
    const name = rawName.toLowerCase();
    const ignored = seen.has(name);
    if (ignored)
      warnings.push(`Duplicate ${name} is ignored by CSP; retained for review`);
    seen.add(name);
    directives.push({ name, values, ignored });
  }
  return { directives, warnings };
}

/** Serialize the parsed token stream. Empty directives and ignored duplicates remain present. */
export function serializeImportedPolicy(policy: ImportedPolicy): string {
  return policy.directives
    .map(({ name, values }) => {
      if (
        !/^[a-z][a-z0-9-]*$/.test(name) ||
        values.some((value) => !value || /[\x00-\x20\x7f;,]/.test(value))
      ) {
        throw new Error('Invalid imported directive or value');
      }
      return [name, ...values].join(' ');
    })
    .join('; ');
}

/** Convert only representable, single-policy imports into a reviewable draft config.
 * Ambiguous or unsupported constructs fail explicitly rather than broadening a policy.
 * Imported dangerous keywords are annotated for mandatory human review.
 */
export function importedPolicyToDraft(
  policy: ImportedPolicy,
): import('../schemas').PolicyConfig {
  if (policy.directives.some((directive) => directive.ignored))
    throw new Error(
      'Duplicate directives require manual review before conversion',
    );
  const base: Record<string, unknown> = {};
  const baseRaw: Record<string, import('../schemas').SourceEntry[]> = {};
  const ruleRaw: Record<string, import('../schemas').SourceEntry[]> = {};
  const baseOnly = new Set([
    'default-src',
    'object-src',
    'base-uri',
    'frame-ancestors',
  ]);
  const supported = new Set([
    'default-src',
    'object-src',
    'base-uri',
    'frame-ancestors',
    'script-src',
    'script-src-elem',
    'script-src-attr',
    'style-src',
    'style-src-elem',
    'style-src-attr',
    'img-src',
    'connect-src',
    'font-src',
    'frame-src',
    'child-src',
    'form-action',
    'media-src',
    'worker-src',
    'manifest-src',
  ]);
  const risky = new Set([
    "'unsafe-inline'",
    "'unsafe-eval'",
    "'unsafe-hashes'",
  ]);
  for (const directive of policy.directives) {
    if (directive.name === 'upgrade-insecure-requests') {
      if (directive.values.length)
        throw new Error(
          'upgrade-insecure-requests with values requires manual review',
        );
      base.upgradeInsecureRequests = true;
      continue;
    }
    if (
      !supported.has(directive.name) ||
      directive.values.some(
        (value) => value.toLowerCase() === "'nonce-{nonce}'",
      )
    ) {
      throw new Error(
        `Directive ${directive.name} contains unsupported syntax; review manually`,
      );
    }
    if (
      directive.values.length === 0 ||
      ['report-uri', 'report-to', 'sandbox'].includes(directive.name)
    ) {
      throw new Error(
        `Directive ${directive.name} requires manual review before conversion`,
      );
    }
    const entries = directive.values.map((source) =>
      risky.has(source.toLowerCase())
        ? { source, reason: 'Imported legacy policy; review required' }
        : source,
    );
    (baseOnly.has(directive.name) ? baseRaw : ruleRaw)[directive.name] =
      entries;
  }
  if (Object.keys(baseRaw).length) base.directives = baseRaw;
  const draft: import('../schemas').PolicyConfig = {
    base,
    ruleSets: Object.keys(ruleRaw).length
      ? [
          {
            name: 'Imported policy',
            purpose: 'Imported sources awaiting ownership review',
            rules: { directives: ruleRaw },
          },
        ]
      : [],
  };
  const result = policyConfigSchema.safeParse(draft);
  if (!result.success)
    throw new Error(
      `Imported policy contains unsupported sources: ${result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`,
    );
  return draft;
}
