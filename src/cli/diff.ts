import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { z } from 'zod';
import { diffPolicies } from '../diff';
import type { Policy } from '../core';
import type { PolicyDiff } from '../diff';

const snapshotSchema = z
  .object({
    schemaVersion: z.literal(1),
    mode: z.enum(['enforce', 'report-only']),
    directives: z.record(
      z.string().regex(/^[a-z][a-z0-9-]*$/),
      z.array(z.string()),
    ),
    contributors: z.array(
      z
        .object({
          directive: z.string(),
          source: z.string(),
          ruleSet: z.string(),
          reason: z.string().optional(),
        })
        .strict(),
    ),
  })
  .strict();
/** Read a committed snapshot without executing code from the referenced revision. */
export async function readGitSnapshot(
  ref: string,
  cwd: string,
): Promise<string> {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._/~^-]*$/.test(ref))
    throw new Error('Invalid Git ref');
  const exec = promisify(execFile);
  try {
    const { stdout } = await exec(
      'git',
      ['show', '--no-ext-diff', '--no-textconv', `${ref}:csp.snapshot.json`],
      { cwd, maxBuffer: 4 * 1024 * 1024, encoding: 'utf8' },
    );
    return stdout;
  } catch {
    throw new Error(
      'Could not read csp.snapshot.json at the Git ref; commit a version 1 snapshot at the repository root.',
    );
  }
}
/** Validate a versioned untrusted snapshot and compare without loading code from it. */
export function diffSnapshot(json: string, current: Policy): PolicyDiff {
  let data: unknown;
  try {
    data = JSON.parse(json) as unknown;
  } catch {
    throw new Error('Invalid snapshot JSON');
  }
  const parsed = snapshotSchema.safeParse(data);
  if (!parsed.success)
    throw new Error('Invalid or unsupported CSP snapshot format');
  const snapshot = parsed.data;
  for (const row of snapshot.contributors) {
    if (!snapshot.directives[row.directive]?.includes(row.source))
      throw new Error('Snapshot contributor does not match a directive source');
  }
  for (const [directive, sources] of Object.entries(snapshot.directives)) {
    if (directive === 'report-uri' || directive === 'report-to') continue;
    for (const source of sources) {
      if (
        !snapshot.contributors.some(
          (row) => row.directive === directive && row.source === source,
        )
      )
        throw new Error('Snapshot source has no contributor');
    }
  }
  // diffPolicies only reads these three values; the adapter never executes snapshot code.
  const previous = {
    config: { mode: snapshot.mode },
    toObject: () => snapshot.directives,
    explain: () => snapshot.contributors,
  } as unknown as Policy;
  return diffPolicies(previous, current);
}
