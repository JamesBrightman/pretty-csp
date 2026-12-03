---
title: CLI
description: Create, inspect, and test policies from the terminal.
---

Use the CLI to create a starter policy, print its header, review permissions, and check snapshots.

Install the package in your application project, then run its `pretty-csp` command with `npx`.

```sh
npm install @jamesbrightman/pretty-csp
npx pretty-csp --help
```

The npm package is named `@jamesbrightman/pretty-csp` and its CLI command is `pretty-csp`. In npm scripts, use `pretty-csp` directly. A global install also makes `pretty-csp` available directly in your terminal.

| Command      | Purpose                                                                                                   |
| ------------ | --------------------------------------------------------------------------------------------------------- |
| `init --yes` | Create a starter policy and rule sets. Preview with `--dry-run`. Use `--force` to replace existing files. |
| `print`      | Serialize a policy as a response-header value.                                                            |
| `explain`    | Show merged permissions with their contributors.                                                          |
| `audit`      | Display advisory findings. Use `--fail-on high` to set the failure threshold.                             |
| `snapshot`   | Check a committed snapshot. Use `--update` after reviewing a policy change.                               |

TypeScript configuration files execute as code. Only load configurations you trust.

## Create and review a policy

From your application project's root, create a starter and inspect it.

```sh
npx pretty-csp init --yes
npx pretty-csp explain
npx pretty-csp audit --fail-on high
npx pretty-csp snapshot
```

Edit the generated rule sets for your application. Assign owners, state why each permission exists, and add request assertions with the [testing helpers](testing.md).

`init` is optional. You can [keep the whole policy in one file](getting-started.md#write-a-policy) and select it with `--config`. The [Files and project structure guide](files.md#what-init-creates) explains every generated file, including which ones are only for the CLI, tests, or snapshots.

Commands load `csp.config.ts` from the current directory by default. In the starter, this file simply re-exports `csp/policy.ts`; it is not a second policy. Pass `--config path/to/policy.ts` to select another file. The CLI loads TypeScript directly; no separate compilation step is required.

The starter uses a nonce placeholder. When printing its header, supply a nonce with `--nonce`. In a server, generate a fresh nonce for every response and use the same value in the header and intended scripts.

## Header import removal

The next release removes the `import` command and the header import APIs from `0.1.0`. Define your policy directly with `definePolicy()` and `defineRuleSet()`, or use `init --yes` as a starting point.

Run `npx pretty-csp --help` for the commands in your installed release.
