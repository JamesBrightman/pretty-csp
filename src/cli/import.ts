import { mkdir, open, rmdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'tldts';
import type { PolicyConfig, RuleSetInput, SourceEntry } from '../schemas';

type SourceLists = Record<string, SourceEntry[]>;
type ImportMode = NonNullable<PolicyConfig['mode']>;

function registrableDomain(source: string): string | undefined {
  const host =
    /^(?:[a-z][a-z0-9+.-]*:\/\/)?(?:\*\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?=[:/]|$)/i.exec(
      source,
    )?.[1];
  if (!host) return undefined;

  const { domain, isIcann, isPrivate } = parse(host, {
    allowPrivateDomains: true,
  });
  return domain && (isIcann || isPrivate) ? domain.toLowerCase() : undefined;
}

/** Split the validated draft by domain without changing its source expressions. */
export function importDraftFiles(
  draft: PolicyConfig,
  mode: ImportMode,
): Map<string, string> {
  const groups = new Map<string, SourceLists>();
  const unassigned: SourceLists = {};
  for (const [directive, entries] of Object.entries(
    draft.base?.directives ?? {},
  )) {
    rejectCapturedNonces(entries, directive);
  }
  for (const ruleSet of draft.ruleSets ?? []) {
    for (const [directive, entries] of Object.entries(
      ruleSet.rules.directives ?? {},
    )) {
      rejectCapturedNonces(entries, directive);
      for (const entry of entries) {
        const domain = registrableDomain(
          typeof entry === 'string' ? entry : entry.source,
        );
        let directives = unassigned;
        if (domain) {
          directives = groups.get(domain) ?? {};
          groups.set(domain, directives);
        }
        (directives[directive] ??= []).push(entry);
      }
    }
  }

  const files = new Map<string, string>();
  const imports: string[] = [];
  const names: string[] = [];
  const addRuleSet = (filename: string, ruleSet: RuleSetInput) => {
    const path = `rule-sets/${filename}.mjs`;
    const name = `ruleSet${names.length + 1}`;
    files.set(
      path,
      `import { defineRuleSet } from '@jamesbrightman/pretty-csp';\n\nexport default defineRuleSet(${JSON.stringify(ruleSet, null, 2)});\n`,
    );
    imports.push(`import ${name} from './${path}';`);
    names.push(name);
  };
  const sortedGroups = Array.from(groups).sort(([first], [second]) =>
    first.localeCompare(second, 'en'),
  );
  for (const [domain, directives] of sortedGroups) {
    addRuleSet(`domain-${domain}`, {
      name: domain,
      purpose: 'Imported domain group. Confirm purpose and owner before use.',
      rules: { directives },
    });
  }
  if (Object.keys(unassigned).length) {
    addRuleSet('unassigned', {
      name: 'Unassigned sources',
      purpose: 'Imported sources that need manual grouping and review.',
      rules: { directives: unassigned },
    });
  }
  files.set(
    'csp.config.mjs',
    [
      "import { definePolicy } from '@jamesbrightman/pretty-csp';",
      ...imports,
      '',
      '// Review this draft before using it in an application.',
      'export default definePolicy({',
      `  mode: ${JSON.stringify(mode)},`,
      `  base: ${JSON.stringify(draft.base ?? {}, null, 2).replace(/\n/g, '\n  ')},`,
      `  ruleSets: [${names.join(', ')}],`,
      '});',
      '',
    ].join('\n'),
  );
  return files;
}

function rejectCapturedNonces(entries: SourceEntry[], directive: string) {
  if (
    entries.some((entry) =>
      /^'nonce-/i.test(typeof entry === 'string' ? entry : entry.source),
    )
  ) {
    throw new Error(
      `Directive ${directive} contains a captured nonce. Migrate it separately using a fresh nonce per response.`,
    );
  }
}

/** Create a new output directory exclusively. Existing paths are never replaced. */
export async function writeImportDraft(
  output: string,
  files: ReadonlyMap<string, string>,
): Promise<void> {
  try {
    await mkdir(output);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST')
      throw new Error(
        `Import output already exists: ${output}. Choose a new directory.`,
      );
    throw error;
  }

  const createdFiles: string[] = [];
  let createdRuleSets = false;
  try {
    if (files.size > 1) {
      await mkdir(join(output, 'rule-sets'));
      createdRuleSets = true;
    }
    for (const [name, content] of files) {
      const path = join(output, name);
      const file = await open(path, 'wx');
      createdFiles.push(path);
      try {
        await file.writeFile(content, 'utf8');
      } finally {
        await file.close();
      }
    }
  } catch (error) {
    try {
      for (const path of createdFiles) await unlink(path);
      if (createdRuleSets) await rmdir(join(output, 'rule-sets'));
      await rmdir(output);
    } catch {
      throw new Error(
        `Import failed and may have left partial files in ${output}`,
        { cause: error },
      );
    }
    throw error;
  }
}
