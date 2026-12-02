import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { definePolicy } from '../core';
import { cspSnapshot } from '../testing';
import { diffSnapshot, readGitSnapshot } from './diff';

const before = definePolicy({ base: { default: ["'self'"] }, ruleSets: [] });
const after = before.withRuleSet({
  name: 'API',
  purpose: 'calls',
  rules: { connect: ['https://api.example.com'] },
});

describe('safe snapshot diff', () => {
  it('compares versioned snapshots with contributor attribution', () => {
    const result = diffSnapshot(JSON.stringify(cspSnapshot(before)), after);
    expect(result.changes).toContainEqual({
      directive: 'connect-src',
      source: 'https://api.example.com',
      ruleSet: 'API',
      change: 'added',
    });
    expect(result.risk).toBe('unknown');
  });
  it('rejects invalid, unversioned, extra and inconsistent snapshots', () => {
    expect(() => diffSnapshot('{', after)).toThrow('Invalid snapshot JSON');
    expect(() => diffSnapshot('{}', after)).toThrow('unsupported');
    expect(() =>
      diffSnapshot(
        JSON.stringify({ ...cspSnapshot(before), contributors: [] }),
        after,
      ),
    ).toThrow('no contributor');
    expect(() =>
      diffSnapshot(JSON.stringify({ ...cspSnapshot(before), extra: 1 }), after),
    ).toThrow('unsupported');
    expect(() =>
      diffSnapshot(
        JSON.stringify({
          ...cspSnapshot(before),
          contributors: [
            {
              directive: 'img-src',
              source: 'https://example.com',
              ruleSet: 'X',
            },
          ],
        }),
        after,
      ),
    ).toThrow('does not match');
  });
  it('reads the root snapshot from a Git ref even when run in a subdirectory', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'pretty-csp-git-'));
    try {
      const git = (...args: string[]) =>
        execFileSync('git', args, { cwd: dir, stdio: 'pipe' });
      git('init');
      await writeFile(
        join(dir, 'csp.snapshot.json'),
        JSON.stringify(cspSnapshot(before)),
      );
      git('add', 'csp.snapshot.json');
      git(
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.com',
        'commit',
        '-m',
        'snapshot',
      );
      await mkdir(join(dir, 'nested'));
      const base = await readGitSnapshot('HEAD', join(dir, 'nested'));
      expect(diffSnapshot(base, after).changes[0]?.source).toBe(
        'https://api.example.com',
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
  it('rejects option-like and shell-like Git refs before invoking Git', async () => {
    await expect(readGitSnapshot('--help', '.')).rejects.toThrow(
      'Invalid Git ref',
    );
    await expect(readGitSnapshot('HEAD;command', '.')).rejects.toThrow(
      'Invalid Git ref',
    );
  });
});
