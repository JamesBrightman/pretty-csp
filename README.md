![pretty-csp: CSP as code](website/static/img/pretty-csp-banner.svg)

`pretty-csp` is CSP as code for TypeScript. Compose reusable rule sets, test permissions, and generate the `Content-Security-Policy` header.

- **Readable.** Record each rule set's purpose and owner; trace permissions with `policy.explain()`.
- **Extendable.** Compose named rule sets and reuse them across policies.
- **Testable.** Assert allowed and blocked requests; review snapshots and audit findings in CI.

## Install

```sh
npm install @jamesbrightman/pretty-csp
```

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

Your application handles nonces and reporting. Request checks can be `indeterminate` when context is missing; verify enforcement in your target browsers.

## Documentation

Start with the [Getting started guide](https://jamesbrightman.github.io/pretty-csp/docs/getting-started).

- [Concepts](https://jamesbrightman.github.io/pretty-csp/docs/concepts) explains how rule sets merge and how to review a contribution.
- [Files and project structure](https://jamesbrightman.github.io/pretty-csp/docs/files) explains the one-file setup, optional rule-set modules, and every file created by `init`.
- [API reference](https://jamesbrightman.github.io/pretty-csp/docs/api) covers policy creation, extension, header generation, request checks, and audits.
- [Testing policies](https://jamesbrightman.github.io/pretty-csp/docs/testing) includes Node and Vitest examples.
- [Integrations](https://jamesbrightman.github.io/pretty-csp/docs/integrations) shows how to set the header and render a nonce.
- [CLI](https://jamesbrightman.github.io/pretty-csp/docs/cli) covers starter policies, header output, explanations, audits, and snapshots.

Use `pnpm docs:dev` for the local docs site or `pnpm docs:build` for the static output in `website/build`.

For local checks and Conventional Commits, see [Contributing](CONTRIBUTING.md).
