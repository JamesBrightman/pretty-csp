import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createJiti } from 'jiti';
import { audit } from '../audit';
import type { Severity } from '../audit';
import type { Policy } from '../core';
import { cspSnapshot } from '../testing';
import { initProject } from './init';
import { importDraftFiles, writeImportDraft } from './import';
import { diffSnapshot, readGitSnapshot } from './diff';
import { importHeader, importedPolicyToDraft } from '../importer';
import { parseViolationReports, replayReports } from '../reports';

export interface CliIo {
  out(message: string): void;
  error(message: string): void;
}
const help =
  'Usage: pretty-csp <init|print|explain|audit|snapshot|diff|import|check-reports> [--config path] [options]';
const importHelp =
  'Usage: pretty-csp import <header> | --file <header-file> [--output <new-directory> [--dry-run] [--mode <report-only|enforce>]]';
const severities: Record<Severity, number> = {
  info: 0,
  low: 1,
  medium: 2,
  high: 3,
};
function argsFor(args: string[]): {
  command: string;
  options: Record<string, string | boolean>;
  positional?: string;
} {
  const [command = 'help', ...rest] = args;
  const options: Record<string, string | boolean> = {};
  let positional: string | undefined;
  const flags = new Set([
    'pretty',
    'update',
    'help',
    'yes',
    'dry-run',
    'force',
  ]);
  const values = new Set([
    'config',
    'nonce',
    'directive',
    'rule-set',
    'fail-on',
    'file',
    'output',
    'base',
    'language',
    'api-origins',
    'report-uri',
    'mode',
  ]);
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]!;
    if (!arg.startsWith('--')) {
      if (
        !['import', 'check-reports'].includes(command) ||
        positional !== undefined
      )
        throw new Error(`Unexpected argument: ${arg}`);
      positional = arg;
      continue;
    }
    const key = arg.slice(2);
    if (flags.has(key)) options[key] = true;
    else if (values.has(key)) {
      const value = rest[++i];
      if (!value || value.startsWith('--'))
        throw new Error(`--${key} requires a value`);
      options[key] = value;
    } else throw new Error(`Unknown option --${key}`);
  }
  return {
    command,
    options,
    ...(positional === undefined ? {} : { positional }),
  };
}
function option(
  options: Record<string, string | boolean>,
  name: string,
): string | undefined {
  return typeof options[name] === 'string'
    ? (options[name] as string)
    : undefined;
}
function isPolicy(value: unknown): value is Policy {
  return (
    !!value &&
    typeof value === 'object' &&
    ['toHeader', 'toObject', 'explain', 'allows'].every(
      (key) =>
        typeof (value as unknown as Record<string, unknown>)[key] ===
        'function',
    ) &&
    'config' in value
  );
}
/** Load only trusted project configuration: imports execute with the user's permissions. */
export async function loadConfigFile(
  path: string,
): Promise<{ default?: unknown; policy?: unknown }> {
  if (['.ts', '.mts', '.cts'].includes(extname(path).toLowerCase())) {
    const jiti = createJiti(path, { moduleCache: false, fsCache: false });
    return (await jiti.import(path)) as { default?: unknown; policy?: unknown };
  }
  return (await import(pathToFileURL(path).href)) as {
    default?: unknown;
    policy?: unknown;
  };
}
/** Runs a command; config is executable code and must come from a trusted project. */
export async function runCli(
  args: string[],
  io: CliIo,
  cwd = process.cwd(),
  loadConfig: (
    path: string,
  ) => Promise<{ default?: unknown; policy?: unknown }> = loadConfigFile,
): Promise<number> {
  try {
    const { command, options, positional } = argsFor(args);
    if (command === 'help' || options.help) {
      io.out(command === 'import' ? importHelp : help);
      return 0;
    }
    if (
      ![
        'init',
        'print',
        'explain',
        'audit',
        'snapshot',
        'diff',
        'import',
        'check-reports',
      ].includes(command)
    )
      throw new Error(`Unsupported command: ${command}. ${help}`);
    if (command === 'init') {
      if (!options.yes)
        throw new Error(
          'Use init --yes and optional --language, --api-origins, --report-uri and --mode flags.',
        );
      const files = await initProject(cwd, {
        dryRun: Boolean(options['dry-run']),
        force: Boolean(options.force),
        language: option(options, 'language') as
          'javascript' | 'typescript' | undefined,
        mode: option(options, 'mode') as 'enforce' | 'report-only' | undefined,
        apiOrigins: option(options, 'api-origins')
          ?.split(',')
          .map((origin) => origin.trim()),
        reportUri: option(options, 'report-uri'),
      });
      io.out(
        `${options['dry-run'] ? 'Would write' : 'Wrote'}:\n${files.join('\n')}\nInstall @jamesbrightman/pretty-csp and Vitest, then configure your server to set policy.headerName and policy.toHeader({ nonce }) on each response.`,
      );
      return 0;
    }
    if (command === 'import') {
      const headerFile = option(options, 'file');
      const output = option(options, 'output');
      if ((!positional && !headerFile) || (positional && headerFile))
        throw new Error(
          'import requires a header string or --file, but not both',
        );
      if (!output && (options['dry-run'] || options.mode))
        throw new Error('--dry-run and --mode require --output for import');
      if (options.force)
        throw new Error(
          'Import requires a new output directory. --force is not supported.',
        );
      const header = headerFile
        ? (await readFile(resolve(cwd, headerFile), 'utf8')).replace(
            /\r?\n$/,
            '',
          )
        : positional!;
      const parsed = importHeader(header);
      const draft = importedPolicyToDraft(parsed);
      if (output) {
        const mode = option(options, 'mode') ?? 'report-only';
        if (mode !== 'enforce' && mode !== 'report-only')
          throw new Error('--mode must be enforce or report-only');
        const files = importDraftFiles(draft, mode);
        const destination = resolve(cwd, output);
        if (!options['dry-run']) await writeImportDraft(destination, files);
        io.out(
          `${options['dry-run'] ? 'Would write to' : 'Wrote to'} ${destination}:\n${Array.from(files.keys()).join('\n')}\nReview the draft and assign owners before use.`,
        );
        return 0;
      }
      io.out(
        JSON.stringify(
          {
            draft,
            warnings: parsed.warnings,
            note: 'Review the draft before saving; no files were written.',
          },
          null,
          2,
        ),
      );
      return 0;
    }
    const defaultConfig = existsSync(resolve(cwd, 'csp.config.ts'))
      ? 'csp.config.ts'
      : 'csp.config.mjs';
    const path = resolve(cwd, option(options, 'config') ?? defaultConfig);
    const module = await loadConfig(path);
    const candidate = module.default ?? module.policy;
    const policy: unknown =
      candidate && typeof candidate === 'object' && 'policy' in candidate
        ? candidate.policy
        : candidate;
    if (!isPolicy(policy))
      throw new Error(
        'Config must export a Policy as default, as policy, or as default.policy',
      );
    if (command === 'diff') {
      const ref = option(options, 'base');
      if (!ref)
        throw new Error(
          'diff requires --base <git-ref> and a committed csp.snapshot.json at the repository root',
        );
      const result = diffSnapshot(await readGitSnapshot(ref, cwd), policy);
      io.out(JSON.stringify(result, null, 2));
      return 0;
    }
    if (command === 'check-reports') {
      if (!positional) throw new Error('check-reports requires a JSON file');
      const contents = await readFile(resolve(cwd, positional), 'utf8');
      const results = replayReports(
        policy.toObject(),
        parseViolationReports(contents),
      );
      io.out(JSON.stringify(results, null, 2));
      return results.some(({ result }) => result.status !== 'allowed') ? 1 : 0;
    }
    if (command === 'print') {
      io.out(
        policy.toHeader({
          ...(option(options, 'nonce')
            ? { nonce: option(options, 'nonce') }
            : {}),
          pretty: Boolean(options.pretty),
        }),
      );
      return 0;
    }
    if (command === 'explain') {
      const directive = option(options, 'directive'),
        ruleSet = option(options, 'rule-set');
      const rows = policy
        .explain()
        .filter(
          (row) =>
            (!directive || row.directive === directive) &&
            (!ruleSet || row.ruleSet === ruleSet),
        );
      io.out(JSON.stringify(rows, null, 2));
      return 0;
    }
    if (command === 'audit') {
      const threshold = option(options, 'fail-on') ?? 'high';
      if (!Object.hasOwn(severities, threshold))
        throw new Error('--fail-on must be high, medium, low or info');
      const findings = audit(policy);
      io.out(JSON.stringify(findings, null, 2));
      return findings.some(
        (finding) =>
          severities[finding.severity] >= severities[threshold as Severity],
      )
        ? 1
        : 0;
    }
    const file = resolve(cwd, option(options, 'file') ?? 'csp.snapshot.json');
    const expected = `${JSON.stringify(cspSnapshot(policy), null, 2)}\n`;
    if (options.update) {
      await writeFile(file, expected, 'utf8');
      io.out(`Updated ${file}`);
      return 0;
    }
    let actual: string;
    try {
      actual = await readFile(file, 'utf8');
    } catch {
      throw new Error(
        `Snapshot not found: ${file}. Run snapshot --update to create it.`,
      );
    }
    if (actual !== expected) {
      io.error(
        'CSP snapshot differs. Review the policy and run snapshot --update.',
      );
      return 1;
    }
    io.out('CSP snapshot matches.');
    return 0;
  } catch (error) {
    io.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
