import { lstat, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { definePolicy } from '../core';
import { k } from '../keywords';
import { cspSnapshot } from '../testing';

export interface InitOptions {
  force?: boolean;
  dryRun?: boolean;
  now?: Date;
}
/** Create a small owned JS starter. Existing paths require force and symlinks are rejected. */
export async function initProject(
  cwd: string,
  options: InitOptions = {},
): Promise<string[]> {
  const review = new Date(options.now ?? new Date());
  review.setUTCFullYear(review.getUTCFullYear() + 1);
  const reviewBy = review.toISOString().slice(0, 10);
  const policy = definePolicy({
    mode: 'report-only',
    base: {
      default: [k.self],
      scripts: [k.self, k.nonce, k.strictDynamic],
      objects: [k.none],
      baseUri: [k.self],
      frameAncestors: [k.none],
      upgradeInsecureRequests: true,
    },
    ruleSets: [
      {
        name: 'App assets',
        purpose: 'Images used by the application',
        owner: 'TODO: assign owner',
        reviewBy,
        rules: { images: [k.self, 'data:', 'blob:'] },
      },
    ],
  });
  const files: Record<string, string> = {
    'csp.config.mjs': "export { policy as default } from './csp/policy.mjs';\n",
    'csp/policy.mjs': `import { definePolicy, k } from 'pretty-csp';\nimport { appAssets } from './rule-sets/app-assets.mjs';\n\nexport const policy = definePolicy({\n  mode: 'report-only',\n  base: { default: [k.self], scripts: [k.self, k.nonce, k.strictDynamic], objects: [k.none], baseUri: [k.self], frameAncestors: [k.none], upgradeInsecureRequests: true },\n  ruleSets: [appAssets],\n});\n`,
    'csp/rule-sets/app-assets.mjs': `import { defineRuleSet, k } from 'pretty-csp';\n\nexport const appAssets = defineRuleSet({ name: 'App assets', purpose: 'Images used by the application', owner: 'TODO: assign owner', reviewBy: '${reviewBy}', rules: { images: [k.self, 'data:', 'blob:'] } });\n`,
    'csp/policy.test.mjs': `import { readFile } from 'node:fs/promises';\nimport { expect, test } from 'vitest';\nimport { cspMatchers, cspSnapshot } from 'pretty-csp/testing';\nimport { policy } from './policy.mjs';\n\nexpect.extend(cspMatchers);\ntest('blocks untrusted connections and has no high-risk findings', () => {\n  expect(policy).toBlock('connect', 'https://untrusted.example/', { origin: 'https://site.example', redirectCount: 0 });\n  expect(policy).toPassAudit({ maxSeverity: 'low' });\n});\ntest('matches the reviewed CSP snapshot', async () => {\n  const snapshot = JSON.parse(await readFile(new URL('../csp.snapshot.json', import.meta.url), 'utf8'));\n  expect(cspSnapshot(policy)).toEqual(snapshot);\n});\n`,
    'csp.snapshot.json': `${JSON.stringify(cspSnapshot(policy), null, 2)}\n`,
  };
  async function stat(path: string) {
    try {
      return await lstat(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
      throw error;
    }
  }
  for (const directory of ['csp', 'csp/rule-sets']) {
    const dir = await stat(join(cwd, directory));
    if (dir?.isSymbolicLink() || (dir && !dir.isDirectory()))
      throw new Error(`${directory} must be a directory and not a symlink`);
  }
  for (const file of Object.keys(files)) {
    const current = await stat(join(cwd, file));
    if (current?.isSymbolicLink() || (current && !current.isFile()))
      throw new Error(`Refusing non-file or symlink: ${file}`);
    if (current && !options.force)
      throw new Error(
        `File already exists: ${file}. Use --force to replace it.`,
      );
  }
  if (!options.dryRun) {
    await mkdir(join(cwd, 'csp/rule-sets'), { recursive: true });
    for (const [file, content] of Object.entries(files))
      await writeFile(join(cwd, file), content, {
        encoding: 'utf8',
        flag: options.force ? 'w' : 'wx',
      });
  }
  return Object.keys(files);
}
