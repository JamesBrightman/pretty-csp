---
title: CLI
description: Use the experimental pretty-csp command line tools.
---

The experimental `pretty-csp` CLI can initialize, print, explain, audit, snapshot, diff, import, and check policy data.

From a [built checkout](getting-started.md#build-from-source), run it as `node dist/cli.js`. Use `--config path` to select a policy file that exports a policy.

To run the npm release without installing it in your project first, use `npx @jamesbrightman/pretty-csp`.

| Command             | Purpose                                                                                               |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| `init`              | Create starter files; `--yes` uses defaults, `--dry-run` previews, and `--force` permits overwriting. |
| `print`             | Serialize a policy as a response-header value.                                                        |
| `explain`           | Show merged permissions with their contributors.                                                      |
| `audit`             | Display advisory findings.                                                                            |
| `snapshot`          | Save a reviewable policy snapshot.                                                                    |
| `diff --base <ref>` | Compare against a committed snapshot without executing the base configuration.                        |
| `import`            | Parse an existing policy header and emit a draft for manual review.                                   |
| `check-reports`     | Replay supported violation reports conservatively.                                                    |

JavaScript and TypeScript configuration files execute as code. Only load configurations you trust.

## Import an existing policy

Save the value of one CSP header in `header.txt`. Preview the files, then run the command again without `--dry-run` to write them to the new directory.

```sh
node dist/cli.js import --file header.txt --output csp-draft --dry-run
node dist/cli.js import --file header.txt --output csp-draft
node dist/cli.js print --config csp-draft/csp.config.mjs
```

The generated config uses report-only mode by default. Pass `--mode enforce` to create an enforcement draft. Review the policy before connecting it to your application.

Resource hosts with the same registrable domain share a rule set. The Public Suffix List keeps separate tenants on shared hosts in different groups when the hosting suffix appears in the list. Base directives stay in the policy. Keywords, scheme-only sources, IP addresses, and hosts with unrecognized suffixes go into `rule-sets/unassigned.mjs` when present. Assign owners and confirm each group's purpose before adopting it.

Omit `--output` to print a JSON draft. Empty, duplicate, and unsupported directives require manual review. A captured nonce prevents writing files because a deployed policy needs a fresh nonce for each response.

Run `npx @jamesbrightman/pretty-csp --help` for the current command syntax. The CLI is experimental and may change between releases.
