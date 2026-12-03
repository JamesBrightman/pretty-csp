import { lstat, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { definePolicy } from '../core';
import { sourceExpressions } from '../keywords';
import { cspSnapshot } from '../testing';

export interface InitOptions {
  force?: boolean;
  dryRun?: boolean;
  now?: Date;
  language?: 'javascript' | 'typescript';
  apiOrigins?: readonly string[];
  reportUri?: string;
  mode?: 'enforce' | 'report-only';
}
/** Create a small owned JS starter. Existing paths require force and symlinks are rejected. */
export async function initProject(
  cwd: string,
  options: InitOptions = {},
): Promise<string[]> {
  const language = options.language ?? 'javascript';
  if (!['javascript', 'typescript'].includes(language))
    throw new Error('language must be javascript or typescript');
  const mode = options.mode ?? 'report-only';
  if (!['enforce', 'report-only'].includes(mode))
    throw new Error('mode must be enforce or report-only');
  const apiOrigins = [...new Set(options.apiOrigins ?? [])];
  for (const origin of apiOrigins) {
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`Invalid API origin: ${origin}`);
    }
    if (
      !['http:', 'https:'].includes(parsed.protocol) ||
      parsed.username ||
      parsed.password ||
      parsed.origin !== origin
    )
      throw new Error(
        `API origins must be HTTP(S) origins without paths, credentials or trailing slash: ${origin}`,
      );
  }
  if (options.reportUri) {
    let parsed: URL;
    try {
      parsed = new URL(options.reportUri);
    } catch {
      throw new Error('Invalid reporting URL');
    }
    if (
      !['http:', 'https:'].includes(parsed.protocol) ||
      parsed.username ||
      parsed.password ||
      parsed.hash
    )
      throw new Error(
        'Reporting URL must be an HTTP(S) URL without credentials or fragment',
      );
  }
  const review = new Date(options.now ?? new Date());
  review.setUTCFullYear(review.getUTCFullYear() + 1);
  const reviewBy = review.toISOString().slice(0, 10);
  const policy = definePolicy({
    mode,
    ...(options.reportUri ? { reporting: { uri: options.reportUri } } : {}),
    base: {
      default: [sourceExpressions.self],
      scripts: [
        sourceExpressions.self,
        sourceExpressions.nonce,
        sourceExpressions.strictDynamic,
      ],
      objects: [sourceExpressions.none],
      baseUri: [sourceExpressions.self],
      frameAncestors: [sourceExpressions.none],
      upgradeInsecureRequests: true,
    },
    ruleSets: [
      {
        name: 'App assets',
        purpose: 'Images used by the application',
        owner: 'TODO: assign owner',
        reviewBy,
        rules: { images: [sourceExpressions.self, 'data:', 'blob:'] },
      },
      ...(apiOrigins.length
        ? [
            {
              name: 'App API',
              purpose: 'Application API connections',
              owner: 'TODO: assign owner',
              reviewBy,
              rules: { connect: apiOrigins },
            },
          ]
        : []),
    ],
  });
  const extension = language === 'typescript' ? 'ts' : 'mjs';
  const importExtension = language === 'typescript' ? '' : '.mjs';
  const apiImport = apiOrigins.length
    ? `import { appApi } from './rule-sets/app-api${importExtension}';\n`
    : '';
  const reporting = options.reportUri
    ? `  reporting: { uri: ${JSON.stringify(options.reportUri)} },\n`
    : '';
  const apiTest = apiOrigins.length
    ? `  expect(policy).toAllow('connect', ${JSON.stringify(apiOrigins[0] + '/')}, { origin: 'https://site.example', redirectCount: 0 });\n`
    : '';
  const files: Record<string, string> = {
    [`csp.config.${extension}`]: `export { policy as default } from './csp/policy${importExtension}';\n`,
    [`csp/policy.${extension}`]: `import { definePolicy, sourceExpressions } from '@jamesbrightman/pretty-csp';\nimport { appAssets } from './rule-sets/app-assets${importExtension}';\n${apiImport}\nexport const policy = definePolicy({\n  mode: ${JSON.stringify(mode)},\n${reporting}  base: { default: [sourceExpressions.self], scripts: [sourceExpressions.self, sourceExpressions.nonce, sourceExpressions.strictDynamic], objects: [sourceExpressions.none], baseUri: [sourceExpressions.self], frameAncestors: [sourceExpressions.none], upgradeInsecureRequests: true },\n  ruleSets: [appAssets${apiOrigins.length ? ', appApi' : ''}],\n});\n`,
    [`csp/rule-sets/app-assets.${extension}`]: `import { defineRuleSet, sourceExpressions } from '@jamesbrightman/pretty-csp';\n\nexport const appAssets = defineRuleSet({ name: 'App assets', purpose: 'Images used by the application', owner: 'TODO: assign owner', reviewBy: '${reviewBy}', rules: { images: [sourceExpressions.self, 'data:', 'blob:'] } });\n`,
    [`csp/policy.test.${extension}`]: `import { readFile } from 'node:fs/promises';\nimport { expect, test } from 'vitest';\nimport { cspMatchers, cspSnapshot } from '@jamesbrightman/pretty-csp/testing';\nimport { policy } from './policy${importExtension}';\n\nexpect.extend(cspMatchers);\ntest('blocks untrusted connections and has no high-risk findings', () => {\n${apiTest}  expect(policy).toBlock('connect', 'https://untrusted.example/', { origin: 'https://site.example', redirectCount: 0 });\n  expect(policy).toPassAudit({ maxSeverity: 'low' });\n});\ntest('matches the reviewed CSP snapshot', async () => {\n  const snapshot = JSON.parse(await readFile(new URL('../csp.snapshot.json', import.meta.url), 'utf8'));\n  expect(policy).toMatchCspSnapshot(snapshot);\n});\n`,
    'csp.snapshot.json': `${JSON.stringify(cspSnapshot(policy), null, 2)}\n`,
  };
  if (apiOrigins.length)
    files[`csp/rule-sets/app-api.${extension}`] =
      `import { defineRuleSet } from '@jamesbrightman/pretty-csp';\n\nexport const appApi = defineRuleSet({ name: 'App API', purpose: 'Application API connections', owner: 'TODO: assign owner', reviewBy: '${reviewBy}', rules: { connect: ${JSON.stringify(apiOrigins)} } });\n`;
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
