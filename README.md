# pretty-csp

![pretty-csp — a friendlier look at Content Security Policy](website/static/img/pretty-csp-logo.svg)

Build Content Security Policies in TypeScript. Group permissions by feature, generate the response header, and review which sources each rule set adds.

- **Readable.** Give each rule set a name, purpose, and owner. Use `policy.explain()` to trace a source to every rule set that contributed it.
- **Extendable.** Add reusable rule sets one at a time or together with `policy.withRuleSet([imageCdn, appApi])`. Remove them as features change, and write custom audit rules for your team's conventions.
- **Testable.** Assert which requests should pass, check advisory audit findings, and review policy snapshots in CI.

## Example

```ts
import {
  definePolicy,
  defineRuleSet,
  SELF,
  NONE,
} from '@jamesbrightman/pretty-csp';

const imageCdn = defineRuleSet({
  name: 'Image CDN',
  purpose: 'Serve product images',
  owner: 'web',
  rules: { images: ['https://cdn.example.com'] },
});

const policy = definePolicy({
  base: {
    default: [SELF],
    images: [SELF],
    objects: [NONE],
    baseUri: [SELF],
    frameAncestors: [NONE],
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

Install the package with `npm install @jamesbrightman/pretty-csp`, then follow the [Getting started guide](https://jamesbrightman.github.io/pretty-csp/docs/getting-started) to create your first policy.

- [Concepts](https://jamesbrightman.github.io/pretty-csp/docs/concepts) explains how rule sets merge and how to review a contribution.
- [Files and project structure](https://jamesbrightman.github.io/pretty-csp/docs/files) explains the one-file setup, optional rule-set modules, and every file created by `init`.
- [API reference](https://jamesbrightman.github.io/pretty-csp/docs/api) covers policy creation, extension, header generation, request checks, and audits.
- [Testing policies](https://jamesbrightman.github.io/pretty-csp/docs/testing) includes Node and Vitest examples.
- [Integrations](https://jamesbrightman.github.io/pretty-csp/docs/integrations) shows how to set the header and render a nonce.
- [CLI](https://jamesbrightman.github.io/pretty-csp/docs/cli) covers starter policies, header output, explanations, audits, and snapshots.

Use `pnpm docs:dev` for the local docs site or `pnpm docs:build` for the static output in `website/build`.

## Development

The package and repository toolchain support Node.js 20 or newer. Use pnpm 10.17.1.

All new commits and PR titles use Conventional Commits. See [CONTRIBUTING.md](CONTRIBUTING.md) for the format and local hook setup.

```sh
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm build
```

The [maintainer release guide](https://github.com/JamesBrightman/pretty-csp/blob/main/RELEASE.md) covers package verification and publishing.
