import type { Policy } from './core';

export interface PolicyChange {
  directive: string;
  source: string;
  ruleSet: string;
  change: 'added' | 'removed' | 'modified';
  detail?: string;
}
export interface PolicyDiff {
  changes: PolicyChange[];
  risk: 'increased' | 'unknown' | 'unchanged';
}
/** Compare source attribution as well as header and delivery changes. Risk is conservative, not a proof. */
export function diffPolicies(before: Policy, after: Policy): PolicyDiff {
  const key = (row: {
    directive: string;
    source: string;
    ruleSet: string;
    reason?: string;
  }) =>
    JSON.stringify([
      row.directive,
      row.source,
      row.ruleSet,
      row.reason ?? null,
    ]);
  const oldRows = new Map(before.explain().map((row) => [key(row), row]));
  const newRows = new Map(after.explain().map((row) => [key(row), row]));
  const changes: PolicyChange[] = [];
  for (const [id, row] of oldRows)
    if (!newRows.has(id))
      changes.push({
        directive: row.directive,
        source: row.source,
        ruleSet: row.ruleSet,
        change: 'removed',
        ...(row.reason ? { detail: row.reason } : {}),
      });
  for (const [id, row] of newRows)
    if (!oldRows.has(id))
      changes.push({
        directive: row.directive,
        source: row.source,
        ruleSet: row.ruleSet,
        change: 'added',
        ...(row.reason ? { detail: row.reason } : {}),
      });
  const beforeObj = before.toObject(),
    afterObj = after.toObject();
  for (const directive of new Set([
    ...Object.keys(beforeObj),
    ...Object.keys(afterObj),
  ])) {
    if (
      JSON.stringify(beforeObj[directive]) !==
        JSON.stringify(afterObj[directive]) &&
      !changes.some((c) => c.directive === directive)
    )
      changes.push({
        directive,
        source: '',
        ruleSet: 'base',
        change: 'modified',
        detail: 'Directive value changed',
      });
  }
  if (before.config.mode !== after.config.mode)
    changes.push({
      directive: '(mode)',
      source: '',
      ruleSet: 'base',
      change: 'modified',
      detail: `${before.config.mode} → ${after.config.mode}`,
    });
  changes.sort(
    (a, b) =>
      a.directive.localeCompare(b.directive) ||
      a.source.localeCompare(b.source) ||
      a.ruleSet.localeCompare(b.ruleSet) ||
      a.change.localeCompare(b.change),
  );
  const headersChanged =
    JSON.stringify(beforeObj) !== JSON.stringify(afterObj) ||
    before.config.mode !== after.config.mode;
  const dangerous = changes.some(
    (change) =>
      change.change === 'added' &&
      !(beforeObj[change.directive] ?? []).includes(change.source) &&
      /^(?:\*|https?:|data:|'unsafe-(?:inline|eval|hashes)')$/.test(
        change.source,
      ),
  );
  return {
    changes,
    risk: dangerous ? 'increased' : headersChanged ? 'unknown' : 'unchanged',
  };
}
