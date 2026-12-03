---
title: CLI
description: Create, inspect, and test policies from the terminal.
---

Use the CLI to create a starter policy, print its header, review permissions, and check snapshots.

From a [built checkout](getting-started.md#build-from-source), run it as `node dist/cli.js`. To run a published release, use `npx @jamesbrightman/pretty-csp`. Select your policy file with `--config path`.

| Command                | Purpose                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| `init --yes`           | Create a starter policy and rule sets. Preview with `--dry-run`. Use `--force` to replace existing files. |
| `print`                | Serialize a policy as a response-header value.                                                            |
| `explain`              | Show merged permissions with their contributors.                                                          |
| `audit`                | Display advisory findings. Use `--fail-on high` to set the failure threshold.                             |
| `snapshot`             | Check a committed snapshot. Use `--update` after reviewing a policy change.                               |
| `diff --base <ref>`    | Compare with a committed snapshot from another Git ref.                                                   |
| `check-reports <file>` | Replay supported violation reports against a policy.                                                      |

JavaScript and TypeScript configuration files execute as code. Only load configurations you trust.

## Create and review a policy

From the repository root, create a starter and inspect it.

```sh
node dist/cli.js init --yes
node dist/cli.js explain --config csp.config.mjs
node dist/cli.js audit --config csp.config.mjs --fail-on high
node dist/cli.js snapshot --config csp.config.mjs
```

Edit the generated rule sets for your application. Assign owners, state why each permission exists, and add request assertions with the [testing helpers](testing.md).

The starter uses a nonce placeholder. When printing its header, supply a nonce with `--nonce`. In a server, generate a fresh nonce for every response and use the same value in the header and intended scripts.

## Header import removal

The next release removes the `import` command and the header import APIs from `0.1.0`. Define your policy directly with `definePolicy()` and `defineRuleSet()`, or use `init --yes` as a starting point.

Run `npx @jamesbrightman/pretty-csp --help` for the commands in your installed release.
