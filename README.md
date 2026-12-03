# pretty-csp

![pretty-csp — a friendlier look at Content Security Policy](website/static/img/pretty-csp-logo.svg)

Build Content Security Policies in TypeScript or JavaScript. Group permissions by feature, generate the response header, and review which sources each rule set adds.

- **Readable.** Give each rule set a name, purpose, and owner. Use `policy.explain()` to trace a source to every rule set that contributed it.
- **Extendable.** Add or remove reusable rule sets as features change. Write custom audit rules for your team's conventions.
- **Testable.** Assert which requests should pass, check advisory audit findings, and review policy diffs and snapshots in CI.

## Example

```ts
import { definePolicy, defineRuleSet, sourceExpressions } from 'pretty-csp';

const imageCdn = defineRuleSet({
  name: 'Image CDN',
  purpose: 'Serve product images',
  owner: 'web',
  rules: { images: ['https://cdn.example.com'] },
});

const policy = definePolicy({
  base: {
    default: [sourceExpressions.self],
    images: [sourceExpressions.self],
    objects: [sourceExpressions.none],
    baseUri: [sourceExpressions.self],
    frameAncestors: [sourceExpressions.none],
  },
  ruleSets: [imageCdn],
  mode: 'report-only',
});

console.log(policy.headerName, policy.toHeader());
console.table(policy.explain());

const image = policy.allows('img-src', 'https://cdn.example.com/product.jpg', {
  origin: 'https://shop.example.com',
  redirectCount: 0,
});
console.log(image.status); // allowed
```

Your server sets the header, renders per-response nonces when needed, and configures reporting. Request checks can return `indeterminate` when context is missing. Verify your rollout in the browsers you support.

## Documentation

`pretty-csp` is currently unpublished. Follow [Getting started](website/docs/getting-started.md) to build the package from source and run a complete example.

- [Concepts](website/docs/concepts.md) explains how rule sets merge and how to review a contribution.
- [API reference](website/docs/api.md) covers policy creation, rendering, audit, diff, report replay, and import.
- [Testing policies](website/docs/testing.md) includes Node and Vitest examples.
- [Integrations](website/docs/integrations.md) shows how to set the header and render a nonce.
- [CLI](website/docs/cli.md) covers snapshots and importing an existing header into grouped draft files.

Use `pnpm docs:dev` for the local docs site or `pnpm docs:build` for the static output in `website/build`.

## Development

The package and repository toolchain support Node.js 20 or newer. Use pnpm 10.17.1.

```sh
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm build
```

The implementation is an experimental pre-release. Remaining release work includes broader browser conformance, a complete maintained bypass-host dataset, review of grouped imports with production policies, runnable browser-verified Next.js and Vite projects, npm name ownership verification, and npm Trusted Publisher setup. See [RELEASE.md](RELEASE.md) for the manual provenance publishing workflow and the account steps it requires.
