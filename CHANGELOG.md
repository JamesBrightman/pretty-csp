# pretty-csp

## 0.2.1

### Patch Changes

- Match the npm banner to the documentation site with a Lobster wordmark, scarlet lettering, and yellow beige background. Outline the wordmark so it renders consistently without installed fonts.

  Shorten the package description and README introduction, surface the install command, and move contributor checks into the contributing guide.

## 0.2.0

Create readable policies in TypeScript, extend them with reusable rule sets, and test the requests they allow. This release simplifies the API around those workflows and includes breaking changes from 0.1.0.

### Added and improved

- Add several rule sets in one call: `policy.withRuleSet([imageCdn, appApi])`. Single rule sets, readonly arrays, and array spreads are supported. The entire update is validated together, and invalid or duplicate rule sets leave the original policy unchanged.
- Use TypeScript throughout CLI starters and integration examples. The playground accepts type annotations, type-only imports, assertions, and `satisfies` expressions in policy declarations.
- Export `CspAssertions` from the testing entry point and generate `csp/vitest.d.ts` so starter tests type-check with custom matchers.
- Try policy creation, extension, and request tests in the interactive playground, with editable policy code and a formatted response-header preview.
- Expand the documentation with API examples, optional file layouts, and Node, Express, Next.js, and vanilla React integrations. Policies can live anywhere in an application and be kept in one file or split into rule-set modules.

### Fixed

- Make `pretty-csp --help` print usage and exit successfully, matching the documented command.

### Breaking changes

- Replace `sourceExpressions` and `NONCE_PLACEHOLDER` with named uppercase keyword exports.
- Remove delivery mode: the `mode` option, `init --mode`, and `policy.headerName`. Set the `Content-Security-Policy` response header explicitly with `policy.toHeader()`.
- Change policy snapshots to schema version 2 without a delivery-mode field.
- Generate TypeScript starter files only and remove `init --language`. The default CLI configuration is `csp.config.ts`.
- Remove header import: `pretty-csp import`, `importHeader`, `serializeImportedPolicy`, and `importedPolicyToDraft`. Create policies with `definePolicy()` and `defineRuleSet()`.
- Remove policy comparison: `pretty-csp diff`, `diffPolicies`, `PolicyDiff`, and `PolicyChange`. Review policy changes with snapshots and version control.
- Remove violation-report replay: `pretty-csp check-reports`, `policy.check()`, `parseViolationReports`, `replayReports`, `ViolationReport`, and `ReplayResult`. Test explicit requests with `policy.allows()` or the testing matchers.
- Remove `policy.toMetaContent()`. Deliver the policy through the response header.

### Upgrade from 0.1.0

Replace source-expression imports using this mapping:

| Previous expression                            | Named export       |
| ---------------------------------------------- | ------------------ |
| `sourceExpressions.self`                       | `SELF`             |
| `sourceExpressions.none`                       | `NONE`             |
| `sourceExpressions.nonce`, `NONCE_PLACEHOLDER` | `NONCE`            |
| `sourceExpressions.strictDynamic`              | `STRICT_DYNAMIC`   |
| `sourceExpressions.reportSample`               | `REPORT_SAMPLE`    |
| `sourceExpressions.wasmUnsafeEval`             | `WASM_UNSAFE_EVAL` |

Remove `mode` from existing configurations; it is rejected as an unknown property. Set the header directly:

```ts
response.setHeader('Content-Security-Policy', policy.toHeader());
```

If the policy contains `NONCE`, generate a fresh nonce per response and pass it to both `policy.toHeader({ nonce })` and the intended script elements. Reporting endpoint configuration remains supported for enforced policies.

For existing `.mjs` starters, rename policy and config files to `.ts` and use extensionless local imports, or select an existing config explicitly with `--config path/to/policy.ts`. Review and regenerate committed snapshots with `pretty-csp snapshot --update` or your test runner's snapshot update command.

## 0.1.0

First public release as `@jamesbrightman/pretty-csp`. The installed command is `pretty-csp`.

### Minor Changes

- 375b504: Expose `sourceExpressions` and named helpers for risky keywords and hashes in the first public API.
- Generate reviewable policy and rule-set files from supported CSP headers. Group hosts by registrable domain, preview with `--dry-run`, and use report-only mode by default.
- e97e9cb: Add an experimental CSP policy core, matching, audit, migration helpers, testing utilities, and CLI.
