import type { Policy } from '../core';

export type Severity = 'high' | 'medium' | 'low' | 'info';
export interface AuditFinding {
  ruleId: string;
  severity: Severity;
  message: string;
  fix: string;
  directive?: string;
  source?: string;
  ruleSet?: string;
}
export interface AuditRule {
  id: string;
  check(policy: Policy): readonly AuditFinding[];
}
export interface AuditSuppression {
  ruleId: string;
  ruleSet: string;
  reason: string;
}
export interface AuditOptions {
  rules?: readonly AuditRule[];
  suppressions?: readonly AuditSuppression[];
  now?: Date;
}

const sourceFindings = (
  policy: Policy,
  directive: string,
  source: string,
  ruleId: string,
  severity: Severity,
  message: string,
  fix: string,
): AuditFinding[] => {
  const owners = policy
    .explain()
    .filter((row) => row.directive === directive && row.source === source);
  return owners.length
    ? owners.map(({ ruleSet }) => ({
        ruleId,
        severity,
        message,
        fix,
        directive,
        source,
        ruleSet,
      }))
    : [{ ruleId, severity, message, fix, directive, source }];
};

/** Inspect known dangerous policy patterns. Findings are advisory and do not prove a policy safe. */
export function audit(
  policy: Policy,
  options: AuditOptions = {},
): AuditFinding[] {
  const object = policy.toObject();
  const findings: AuditFinding[] = [];
  const add = (
    id: string,
    severity: Severity,
    message: string,
    fix: string,
    directive?: string,
  ) =>
    findings.push({
      ruleId: id,
      severity,
      message,
      fix,
      ...(directive ? { directive } : {}),
    });
  if (!object['script-src'] && !object['default-src'])
    add(
      'missing-script-src',
      'high',
      'Some script execution is unrestricted.',
      'Restrict script-src or default-src.',
      'script-src',
    );
  // script-src-elem falls back to script-src, then default-src. Inspect each explicit list.
  for (const directive of [
    'script-src',
    'script-src-elem',
    'script-src-attr',
    'default-src',
  ]) {
    const sources = object[directive];
    if (!sources) continue;
    const isFallback =
      directive === 'default-src' && object['script-src'] !== undefined;
    if (isFallback) continue;
    const hasNonceOrHash = sources.some((s) =>
      /^'(nonce-|sha(?:256|384|512)-)/i.test(s),
    );
    for (const source of sources.filter(
      (s) => s.toLowerCase() === "'unsafe-inline'" && !hasNonceOrHash,
    ))
      findings.push(
        ...sourceFindings(
          policy,
          directive,
          source,
          'script-unsafe-inline',
          'high',
          'Inline scripts are permitted.',
          'Use nonces or hashes and remove unsafe-inline.',
        ),
      );
    for (const source of sources.filter(
      (s) => s.toLowerCase() === "'unsafe-eval'",
    ))
      findings.push(
        ...sourceFindings(
          policy,
          directive,
          source,
          'script-unsafe-eval',
          'high',
          'Dynamic JavaScript evaluation is permitted.',
          'Remove unsafe-eval and replace dynamic evaluation.',
        ),
      );
    if (
      directive !== 'script-src-attr' &&
      sources.some((source) => source.toLowerCase() === "'strict-dynamic'")
    ) {
      for (const source of sources) {
        if (
          source.toLowerCase() === "'self'" ||
          source === '*' ||
          /^[a-z][a-z0-9+.-]*:$/i.test(source) ||
          /^(?:[a-z][a-z0-9+.-]*:\/\/)?(?:\*|[a-z0-9*.-]+)(?::(?:\*|\d+))?(?:\/[^\s]*)?$/i.test(
            source,
          )
        ) {
          findings.push(
            ...sourceFindings(
              policy,
              directive,
              source,
              'ignored-by-strict-dynamic',
              'info',
              'Modern browsers ignore this source for scripts under strict-dynamic.',
              'Remove it if legacy browser fallback is not needed.',
            ),
          );
        }
      }
    }
    for (const source of sources)
      if (
        ['*', 'https:', 'http:', 'data:'].includes(source.toLowerCase()) ||
        /^(?:https?:\/\/)?\*(?::(?:\*|\d+))?(?:\/[^\s]*)?$/i.test(source)
      )
        findings.push(
          ...sourceFindings(
            policy,
            directive,
            source,
            'script-wildcard',
            'high',
            'A broad script source may permit attacker-controlled scripts.',
            'Restrict script sources and prefer nonces or hashes.',
          ),
        );
  }
  const objects = object['object-src'] ?? object['default-src'];
  if (
    !objects ||
    objects.length !== 1 ||
    objects[0]?.toLowerCase() !== "'none'"
  )
    add(
      'missing-object-src',
      'high',
      'Object embedding is not explicitly blocked.',
      "Set object-src to 'none'.",
      'object-src',
    );
  const broad = (sources: string[] | undefined) =>
    !sources ||
    sources.some(
      (source) =>
        source === '*' ||
        /^[a-z][a-z0-9+.-]*:$/i.test(source) ||
        /^(?:https?:\/\/)?\*(?::(?:\*|\d+))?(?:\/[^\s]*)?$/i.test(source),
    );
  if (broad(object['base-uri']))
    add(
      'missing-base-uri',
      'medium',
      'The document base URL is not sufficiently restricted.',
      "Set base-uri to 'none' or 'self'.",
      'base-uri',
    );
  if (broad(object['frame-ancestors']))
    add(
      'missing-frame-ancestors',
      'medium',
      'Embedding by other sites is not sufficiently restricted.',
      'Restrict frame-ancestors to trusted origins.',
      'frame-ancestors',
    );
  // Small advisory subset informed by Google CSP Evaluator; maintain and review this data.
  // https://github.com/google/csp-evaluator/tree/master/allowlist_bypasses
  const knownBypassDomains = [
    'google.com',
    'googleapis.com',
    'googleusercontent.com',
    'gstatic.com',
  ];
  for (const row of policy.explain()) {
    if (
      ['script-src', 'script-src-elem', 'default-src'].includes(row.directive)
    ) {
      const host = row.source
        .match(/^(?:https?:\/\/)?(?:\*\.)?([a-z0-9.-]+)/i)?.[1]
        ?.toLowerCase();
      if (
        host &&
        knownBypassDomains.some(
          (domain) => host === domain || host.endsWith(`.${domain}`),
        )
      ) {
        findings.push({
          ruleId: 'bypass-host',
          severity: 'medium',
          directive: row.directive,
          source: row.source,
          ruleSet: row.ruleSet,
          message:
            'This script host may expose JSONP or script gadgets that weaken host allowlists.',
          fix: 'Review the host for JSONP endpoints and script gadgets; prefer nonce or hash authorization.',
        });
      }
    }
    if (/^http:/i.test(row.source))
      findings.push({
        ruleId: 'insecure-scheme',
        severity: 'medium',
        directive: row.directive,
        source: row.source,
        ruleSet: row.ruleSet,
        message: 'An insecure HTTP source is permitted.',
        fix: 'Use HTTPS where possible.',
      });
    if (
      /^(?:https?:\/\/)?\*\.[a-z0-9-]+(?::(?:\*|\d+))?(?:\/|$)/i.test(
        row.source,
      ) ||
      /^https?:\/\/\*\.(?:amazonaws\.com|azurewebsites\.net)(?:[/:]|$)/i.test(
        row.source,
      )
    )
      findings.push({
        ruleId: 'broad-wildcard',
        severity: 'medium',
        directive: row.directive,
        source: row.source,
        ruleSet: row.ruleSet,
        message: 'A wildcard covers an unusually broad or shared domain.',
        fix: 'List the specific trusted hosts.',
      });
  }
  if (!object['report-uri'] && !object['report-to'])
    add(
      'no-reporting',
      'low',
      'No reporting destination is configured.',
      'Configure reporting and its endpoint.',
    );
  const today = (options.now ?? new Date()).toISOString().slice(0, 10);
  for (const set of policy.config.ruleSets.filter((s) => s.enabled)) {
    if (!set.owner)
      findings.push({
        ruleId: 'ruleset-metadata',
        severity: 'low',
        ruleSet: set.name,
        message: 'Rule set has no owner.',
        fix: 'Assign an owner.',
      });
    if (set.reviewBy && set.reviewBy < today)
      findings.push({
        ruleId: 'ruleset-metadata',
        severity: 'low',
        ruleSet: set.name,
        message: 'Rule set review date has passed.',
        fix: 'Review permissions regularly.',
      });
  }
  for (const rule of options.rules ?? []) findings.push(...rule.check(policy));
  for (const suppression of options.suppressions ?? [])
    if (
      !suppression.reason.trim() ||
      !suppression.ruleId ||
      !suppression.ruleSet
    )
      throw new Error(
        'Audit suppressions require a rule id, rule set and reason',
      );
  return findings.filter(
    (finding) =>
      !(options.suppressions ?? []).some(
        (s) => s.ruleId === finding.ruleId && s.ruleSet === finding.ruleSet,
      ),
  );
}
