---
'@jamesbrightman/pretty-csp': minor
---

Make policy authoring TypeScript-first throughout the CLI, documentation, playground, and integration examples.

- `pretty-csp init --yes` generates only TypeScript source files: `csp.config.ts`, `csp/policy.ts`, `csp/rule-sets/*.ts`, and `csp/policy.test.ts`. Local imports use extensionless paths suitable for Next.js.
- Remove the `init --language` option. TypeScript is always used for generated files.
- Default CLI config discovery now loads `csp.config.ts`. When upgrading a starter that used `.mjs`, rename its policy/config files to `.ts` and remove `.mjs` suffixes from local imports, or select an existing config explicitly with `--config`.
- The live playground accepts TypeScript type annotations, type-only imports, assertions, and `satisfies` expressions in policy declarations.
- Export the `CspAssertions` type from the testing entry point and generate `csp/vitest.d.ts`, so starter tests type-check with their custom matchers.
