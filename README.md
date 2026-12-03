# pretty-csp

![pretty-csp — a friendlier look at Content Security Policy](website/static/img/pretty-csp-logo.svg)

Build Content Security Policies in TypeScript or JavaScript. Group permissions by feature, generate the response header, and review which sources each rule set adds.

- **Readable.** Give each rule set a name, purpose, and owner. Use `policy.explain()` to trace a source to every rule set that contributed it.
- **Extendable.** Add or remove reusable rule sets as features change. Write custom audit rules for your team's conventions.
- **Testable.** Assert which requests should pass, check advisory audit findings, and review policy snapshots in CI.

## Example

```ts
import {
  definePolicy,
  defineRuleSet,
  sourceExpressions,
} from '@jamesbrightman/pretty-csp';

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
});

console.log(policy.toHeader());
console.table(policy.explain());

const image = policy.allows('img-src', 'https://cdn.example.com/product.jpg', {
  origin: 'https://shop.example.com',
  redirectCount: 0,
});
console.log(image.status); // allowed
```

Your server sets the header, renders per-response nonces when needed, and configures reporting. Request checks can return `indeterminate` when context is missing. Verify your rollout in the browsers you support.

## Documentation

To use a published release, install it with `npm install @jamesbrightman/pretty-csp`. To build from source and run a complete example, follow the [Getting started guide](https://jamesbrightman.github.io/pretty-csp/docs/getting-started).

- [Concepts](https://jamesbrightman.github.io/pretty-csp/docs/concepts) explains how rule sets merge and how to review a contribution.
- [API reference](https://jamesbrightman.github.io/pretty-csp/docs/api) covers policy creation, extension, header generation, request checks, and audits.
- [Testing policies](https://jamesbrightman.github.io/pretty-csp/docs/testing) includes Node and Vitest examples.
- [Integrations](https://jamesbrightman.github.io/pretty-csp/docs/integrations) shows how to set the header and render a nonce.
- [CLI](https://jamesbrightman.github.io/pretty-csp/docs/cli) covers starter policies, header output, explanations, audits, and snapshots.

The next release removes header import, policy comparison, violation-report replay, HTML meta output, and delivery mode to focus on creating, extending, and testing policies. When upgrading from `0.1.0`, omit `mode` and set the `Content-Security-Policy` response header to `policy.toHeader()` instead of reading `policy.headerName`. Review and regenerate snapshots for schema version 2 with `pretty-csp snapshot --update` or your test runner's snapshot update command.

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

The API is experimental. See the [release guide](https://github.com/JamesBrightman/pretty-csp/blob/main/RELEASE.md) and [delivery plan](https://github.com/JamesBrightman/pretty-csp/blob/main/PLAN.md) for publishing and browser compatibility work.
