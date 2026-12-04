---
title: Files and project structure
description: What you need to use pretty-csp, what init creates, and when to split files.
---

Keep the policy in your application's source tree and version control. Your server, tests, and CLI can all import or load that same definition.

## One file is enough

You need a policy definition and application code that sends its value as the `Content-Security-Policy` response header. You can define the policy inside an existing server module or keep it in a file you import. Running `init` is optional.

The base policy and all its rule sets can live in the same `.ts` file. Rule sets do not need their own files, and a policy can use only `base` without any rule sets. See the [complete one-file example](getting-started.md#write-a-policy).

Names such as `policy.ts`, `base-policy.ts`, and `rule-sets/` are organisational choices. Keep them anywhere in your application, such as `src/security/` or `src/lib/`; no policy file is required in the project root. The library does not scan these files or require a particular folder structure. Import your policy where your application sets response headers, then use `policy.toHeader()` there. The [integration examples](integrations.md) show that server step.

## Which filenames matter?

| File or name                    | What it means                                                                                                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `policy.ts` or `base-policy.ts` | Any filename is fine. These are ordinary TypeScript modules. Update imports if you rename or move them.                                                           |
| `csp.config.ts`                 | The CLI looks for this file in the current directory by default. Your application does not need it. Use `--config path/to/your-policy.ts` to choose another file. |
| `policy.test.ts`                | Follows your test runner's naming convention. It is not loaded by the application or the package CLI.                                                             |
| `vitest.d.ts`                   | Supplies TypeScript declarations for the custom Vitest matchers. Include it in your TypeScript project when using those matchers.                                 |
| `csp.snapshot.json`             | The CLI snapshot command's default output/check path. Override it with `--file`. It is not needed to generate a header.                                           |
| A rule set's `name`             | Identifies a rule set in explanations and calls such as `policy.without('Image CDN')`. It must be unique within a policy and does not have to match its filename. |

For CLI use, export the policy as `export const policy = ...` or as the module's default export. When using the library directly, your exported variable can have any name that matches your imports.

## What init creates

Run this from your application project's root:

```sh
npx pretty-csp init --yes
```

The starter separates policy code, rule sets, and checks for convenience:

```text
csp.config.ts
csp.snapshot.json
csp/
  policy.ts
  policy.test.ts
  vitest.d.ts
  rule-sets/
    app-assets.ts
```

| Generated file                | Purpose                                                                                               | When you need it                                                                                                  |
| ----------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `csp/policy.ts`               | Defines the base permissions and combines the rule sets. This is the policy your application imports. | Keep this policy definition, or move it into your preferred module.                                               |
| `csp/rule-sets/app-assets.ts` | Defines the starter's named image permissions, with ownership and review metadata.                    | Needed while `policy.ts` imports it. You can inline the rule set into `policy.ts` and remove that import instead. |
| `csp.config.ts`               | Re-exports the same policy as the default CLI entry point. It does not define another policy.         | Convenient for CLI commands without `--config`; optional for application code.                                    |
| `csp/policy.test.ts`          | Tests request permissions, audit findings, and the committed snapshot using Vitest.                   | For automated testing. It is not required to build or send the header. Install Vitest to run it.                  |
| `csp/vitest.d.ts`             | Teaches TypeScript about matchers such as `toBlock()` and `toPassAudit()`.                            | For TypeScript tests using these Vitest matchers. It has no runtime effect.                                       |
| `csp.snapshot.json`           | Records the policy's directives and their contributors for change review.                             | For `pretty-csp snapshot` and the generated snapshot test. If you remove it, also remove or replace that test.    |

For an application without the CLI or generated tests, keep only `csp/policy.ts` and the rule-set modules it imports. You can omit `csp.config.ts`, `csp/policy.test.ts`, `csp/vitest.d.ts`, and `csp.snapshot.json` together. Inlining the rule sets leaves you with a single policy module.

Adding `--api-origins https://api.example.com` also generates `csp/rule-sets/app-api.ts`, imports it into the policy, and adds an allowed-request assertion to the test.

Edit the starter to suit your application. `init` does not connect it to your framework or start sending headers automatically. Its script policy uses `NONCE`, so your server must generate a fresh nonce per response and pass it to both `policy.toHeader({ nonce })` and the intended script elements. See [integrations](integrations.md).

## Split rule sets when useful

Separate files can help when different features or teams maintain permissions. This structure is optional:

```text
src/security/
  policy.ts
  rule-sets/
    image-cdn.ts
```

```ts title="src/security/rule-sets/image-cdn.ts"
import { defineRuleSet } from '@jamesbrightman/pretty-csp';

export const imageCdn = defineRuleSet({
  name: 'Image CDN',
  purpose: 'Serve product images',
  owner: 'web',
  rules: { images: ['https://cdn.example.com'] },
});
```

```ts title="src/security/policy.ts"
import { definePolicy, SELF, NONE } from '@jamesbrightman/pretty-csp';
import { imageCdn } from './rule-sets/image-cdn';

export const policy = definePolicy({
  base: {
    default: [SELF],
    images: [SELF],
    objects: [NONE],
    baseUri: [SELF],
    frameAncestors: [NONE],
  },
  ruleSets: [imageCdn],
});
```

You can export several rule sets from one module too. Group them by what makes your application easiest to understand; there is no one-file-per-rule-set requirement.

## Point the CLI at your policy

With the structure above, select the policy directly. This works without creating or keeping any root config file:

```sh
npx pretty-csp explain --config src/security/policy.ts
```

Or add a root `csp.config.ts` that forwards to it:

```ts title="csp.config.ts"
export { policy as default } from './src/security/policy';
```

Then `npx pretty-csp explain` loads the same policy your application uses. You can also put the entire policy definition in `csp.config.ts` and import it from your application if you prefer a single file.

If you move generated files, update their imports. If you move the generated test or its snapshot, also update the snapshot's `new URL(...)` path in that test; the CLI's `--file` option does not change test code.
