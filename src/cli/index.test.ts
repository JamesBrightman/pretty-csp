import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { definePolicy } from '../core';
import { loadConfigFile, runCli } from './index';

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
      purpose: 'API calls',
      owner: 'team',
      rules: { connect: ['https://api.example.com'] },
    },
  ],
});
const directories: string[] = [];
afterEach(async () => {
  for (const dir of directories.splice(0))
    await rm(dir, { recursive: true, force: true });
});
async function run(args: string[], cwd = '.') {
  const out: string[] = [],
    errors: string[] = [];
  const code = await runCli(
    args,
    {
      out: (message) => out.push(message),
      error: (message) => errors.push(message),
    },
    cwd,
    async () => ({ default: policy }),
  );
  return { code, out, errors };
}
describe('CLI commands', () => {
  it('prints and explains a policy', async () => {
    expect((await run(['print'])).out[0]).toContain(
      'connect-src https://api.example.com',
    );
    const result = await run(['explain', '--rule-set', 'API']);
    expect(JSON.parse(result.out[0]!)).toEqual([
      {
        directive: 'connect-src',
        source: 'https://api.example.com',
        ruleSet: 'API',
      },
    ]);
  });
  it('reports audit findings with severity threshold', async () => {
    expect((await run(['audit', '--fail-on', 'high'])).code).toBe(0);
    expect((await run(['audit', '--fail-on', 'low'])).code).toBe(1);
    expect((await run(['audit', '--fail-on', 'bad'])).code).toBe(1);
    expect((await run(['audit', '--fail-on', 'constructor'])).code).toBe(1);
  });
  it('checks and explicitly updates snapshots', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'pretty-csp-test-'));
    directories.push(dir);
    expect((await run(['snapshot'], dir)).code).toBe(1);
    expect((await run(['snapshot', '--update'], dir)).code).toBe(0);
    expect(await readFile(join(dir, 'csp.snapshot.json'), 'utf8')).toContain(
      'https://api.example.com',
    );
    expect((await run(['snapshot'], dir)).code).toBe(0);
    await writeFile(join(dir, 'csp.snapshot.json'), '{}');
    expect((await run(['snapshot'], dir)).errors[0]).toContain('differs');
  });
  it('prints help and rejects missing config values', async () => {
    expect((await run(['--help'])).code).toBe(1);
    expect((await run(['help'])).out[0]).toContain('Usage');
    expect((await run(['print', '--config'])).errors[0]).toContain(
      'requires a value',
    );
    const out: string[] = [];
    expect(
      await runCli(
        ['print'],
        { out: () => {}, error: (message) => out.push(message) },
        '.',
        async () => ({ default: {} }),
      ),
    ).toBe(1);
    expect(out[0]).toContain('Config must export');
  });
  it('imports a reviewable draft without writing files', async () => {
    const result = await run([
      'import',
      "default-src 'self'; object-src 'none'",
    ]);
    expect(result.code).toBe(0);
    expect(JSON.parse(result.out[0]!).note).toContain('no files were written');
    expect((await run(['import'])).errors[0]).toContain('requires a header');
  });
  it('previews and writes grouped imports to a new directory', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'pretty-csp-import-'));
    directories.push(dir);
    const header = [
      "default-src 'self'",
      "script-src 'unsafe-eval' https://a.example.co.uk:443/scripts/",
      'img-src *.example.co.uk https://one.github.io/ https://two.github.io/ data: app.internal https://127.0.0.1',
    ].join('; ');
    await writeFile(join(dir, 'header.txt'), header + '\r\n');
    const args = ['import', '--file', 'header.txt', '--output', 'draft'];
    const preview = await run([...args, '--dry-run'], dir);
    expect(preview.code).toBe(0);
    expect(preview.out[0]).toContain('Would write');
    await expect(
      readFile(join(dir, 'draft/csp.config.mjs')),
    ).rejects.toMatchObject({ code: 'ENOENT' });

    const result = await run(args, dir);
    expect(result.code).toBe(0);
    const config = await readFile(join(dir, 'draft/csp.config.mjs'), 'utf8');
    const domain = await readFile(
      join(dir, 'draft/rule-sets/domain-example.co.uk.mjs'),
      'utf8',
    );
    const unassigned = await readFile(
      join(dir, 'draft/rule-sets/unassigned.mjs'),
      'utf8',
    );
    expect(config).toContain('mode: "report-only"');
    expect(config).toContain('"default-src"');
    expect(config).toContain("from './rule-sets/domain-one.github.io.mjs'");
    expect(config).toContain("from './rule-sets/domain-two.github.io.mjs'");
    expect(domain).toContain('https://a.example.co.uk:443/scripts/');
    expect(domain).toContain('*.example.co.uk');
    expect(unassigned).toContain('Imported legacy policy; review required');
    expect(unassigned).toContain('data:');
    expect(unassigned).toContain('app.internal');
    expect(unassigned).toContain('https://127.0.0.1');
    expect((await run(args, dir)).errors[0]).toContain('already exists');
    expect(await readFile(join(dir, 'draft/csp.config.mjs'), 'utf8')).toBe(
      config,
    );
  });
  it('rejects unsupported file drafts before creating the destination', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'pretty-csp-import-'));
    directories.push(dir);
    expect(
      (
        await run(
          ['import', "script-src 'nonce-captured'", '--output', 'draft'],
          dir,
        )
      ).errors[0],
    ).toContain('contains a captured nonce');
    expect(
      (await run(['import', 'sandbox', '--output', 'draft'], dir)).code,
    ).toBe(1);
    await expect(
      readFile(join(dir, 'draft/csp.config.mjs')),
    ).rejects.toMatchObject({ code: 'ENOENT' });
  });
  it('replays reports and fails when a request is blocked or uncertain', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'pretty-csp-reports-'));
    directories.push(dir);
    await writeFile(
      join(dir, 'reports.json'),
      JSON.stringify({
        'csp-report': {
          'effective-directive': 'connect-src',
          'blocked-uri': 'https://untrusted.example/path',
          'document-uri': 'https://site.example/',
        },
      }),
    );
    const result = await run(['check-reports', 'reports.json'], dir);
    expect(result.code).toBe(1);
    expect(JSON.parse(result.out[0]!)[0].result.status).toBe('blocked');
    expect((await run(['check-reports'], dir)).errors[0]).toContain(
      'requires a JSON file',
    );
  });
  it('scaffolds only on request, refuses overwrites and supports dry-run', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'pretty-csp-init-'));
    directories.push(dir);
    expect((await run(['init'], dir)).code).toBe(1);
    expect((await run(['init', '--yes', '--dry-run'], dir)).out[0]).toContain(
      'Would write',
    );
    await expect(
      readFile(join(dir, 'csp.config.mjs'), 'utf8'),
    ).rejects.toThrow();
    expect((await run(['init', '--yes'], dir)).code).toBe(0);
    expect(await readFile(join(dir, 'csp/policy.mjs'), 'utf8')).toContain(
      'mode: "report-only"',
    );
    expect((await run(['init', '--yes'], dir)).errors[0]).toContain(
      'already exists',
    );
    expect((await run(['init', '--yes', '--force'], dir)).code).toBe(0);
    const typedDir = await mkdtemp(join(tmpdir(), 'pretty-csp-init-ts-'));
    directories.push(typedDir);
    expect(
      (
        await run(
          [
            'init',
            '--yes',
            '--language',
            'typescript',
            '--api-origins',
            'https://api.example.com',
            '--report-uri',
            'https://report.example/csp',
            '--mode',
            'enforce',
          ],
          typedDir,
        )
      ).code,
    ).toBe(0);
    expect(await readFile(join(typedDir, 'csp/policy.ts'), 'utf8')).toContain(
      'mode: "enforce"',
    );
    expect(
      await readFile(join(typedDir, 'csp/rule-sets/app-api.ts'), 'utf8'),
    ).toContain('https://api.example.com');
    expect(
      (
        await run(
          ['init', '--yes', '--api-origins', 'ftp://bad.example'],
          typedDir,
        )
      ).code,
    ).toBe(1);
    expect(
      (
        await run(
          ['init', '--yes', '--report-uri', 'javascript:alert(1)'],
          typedDir,
        )
      ).code,
    ).toBe(1);
  });
  it('loads TypeScript configuration and relative TypeScript imports', async () => {
    const dir = await mkdtemp(join(process.cwd(), 'pretty-csp-ts-'));
    directories.push(dir);
    await writeFile(
      join(dir, 'value.ts'),
      "export const value: string = 'loaded';\n",
    );
    await writeFile(
      join(dir, 'config.ts'),
      "import { value } from './value'; export default { value };\n",
    );
    expect((await loadConfigFile(join(dir, 'config.ts'))).default).toEqual({
      value: 'loaded',
    });
  });
  it('rejects unimplemented commands and invalid options', async () => {
    expect((await run(['frobnicate'])).errors[0]).toContain(
      'Unsupported command',
    );
    expect((await run(['print', '--config', 'csp.config.ts'])).code).toBe(0);
    expect((await run(['print', '--invalid'])).code).toBe(1);
  });
});
