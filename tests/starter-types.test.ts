import { execFile } from 'node:child_process';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import { initProject } from '../src/cli/init';

it('generates a TypeScript starter with working matcher declarations', async () => {
  const workspace = resolve(process.cwd());
  const directory = await mkdtemp(join(workspace, 'pretty-csp-starter-'));
  if (!resolve(directory).startsWith(workspace + sep))
    throw new Error('Unexpected starter fixture directory');
  try {
    await initProject(directory, { apiOrigins: ['https://api.example.com'] });
    const files = await readdir(directory, { recursive: true });
    expect(files).toContain('csp.config.ts');
    expect(files.some((file) => file.endsWith('.mjs'))).toBe(false);
    await writeFile(
      join(directory, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          strict: true,
          skipLibCheck: true,
          noEmit: true,
          types: ['node'],
          baseUrl: workspace,
          paths: {
            '@jamesbrightman/pretty-csp': ['src/index.ts'],
            '@jamesbrightman/pretty-csp/testing': ['src/testing/index.ts'],
          },
        },
        include: ['**/*.ts'],
      }),
    );
    await promisify(execFile)(process.execPath, [
      resolve('node_modules/typescript/bin/tsc'),
      '--project',
      join(directory, 'tsconfig.json'),
    ]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 30000);
