# pretty-csp

![pretty-csp: CSP as code](website/static/img/pretty-csp-logo.svg)

`pretty-csp` is CSP as code for TypeScript applications. Keep your policy alongside application code, compose permissions from named rule sets, and test the requests you expect to allow or block. Generate the response header from that definition.

- **Readable.** Give each rule set a name, purpose, and owner. Use `policy.explain()` to trace a source to every rule set that contributed it.
- **Extendable.** Add reusable rule sets one at a time or together with `policy.withRuleSet([imageCdn, appApi])`. Remove them as features change, and write custom audit rules for your team's conventions.
- **Testable.** Assert which requests should pass, check advisory audit findings, and review policy snapshots in CI.

## Define and compose a policy

Save this as `src/security/policy.ts`, or choose a location that suits your application. Commit it to version control with the feature code that needs these permissions.

```ts
import {
  definePolicy,
  defineRuleSet,
  SELF,
  NONE,
} from '@jamesbrightman/pretty-csp';

export const imageCdn = defineRuleSet({
  name: 'Image CDN',
  purpose: 'Serve product images',
  owner: 'web',
  rules: { images: ['https://cdn.example.com'] },
});

const basePolicy = definePolicy({
  base: {
    default: [SELF],
    images: [SELF],
    objects: [NONE],
    baseUri: [SELF],
    frameAncestors: [NONE],
  },
});

export const policy = basePolicy.withRuleSet(imageCdn);
```

Use `basePolicy.withRuleSet([imageCdn, appApi])` to compose several rule sets in one call. Each rule set records the feature's permissions and purpose; `policy.explain()` shows which rule set contributed each source.

## Test the permissions you intend

Import the same policy definition into your tests. Save this beside it as `src/security/policy.test.ts` and run it with `npx tsx --test src/security/policy.test.ts` after adding `tsx` as a dev dependency.

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { policy } from './policy';

const context = { origin: 'https://shop.example.com', redirectCount: 0 };

test('permits catalog images and blocks an unrelated origin', () => {
  assert.equal(
    policy.allows('img-src', 'https://cdn.example.com/product.jpg', context)
      .status,
    'allowed',
  );
  assert.equal(
    policy.allows('img-src', 'https://other.example.com/product.jpg', context)
      .status,
    'blocked',
  );
});
```

Run policy tests with your application tests in CI. Review a feature's rule-set changes, request assertions, and policy snapshots together in the same pull request.

## Generate the response header

Your server imports the policy and generates the header value when building a response:

```ts
response.setHeader('Content-Security-Policy', policy.toHeader());
```

The TypeScript definition is the source of truth. The header string is its generated output. See the [integration examples](https://jamesbrightman.github.io/pretty-csp/docs/integrations) for server and static-host setups.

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
