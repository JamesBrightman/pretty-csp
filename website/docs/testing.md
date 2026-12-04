---
title: Testing policies
description: Assert expected requests, review policy changes, and check audit findings.
---

Policy tests import the same TypeScript definition as your server. Keep those tests beside the policy, commit them together, and run them with application tests in CI.

Start with two decisions that matter to your application. Its product CDN should be allowed to serve images, and an unrelated origin should be blocked. Save this example as `src/security/policy.test.ts` next to the policy from [Getting started](getting-started.md#write-a-policy).

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { policy } from './policy';

const request = { origin: 'https://shop.example.com', redirectCount: 0 };

test('permits product images and blocks an unrelated origin', () => {
  const needed = policy.allows(
    'img-src',
    'https://cdn.example.com/product.jpg',
    request,
  );
  const unrelated = policy.allows(
    'img-src',
    'https://other.example.com/product.jpg',
    request,
  );

  assert.equal(needed.status, 'allowed');
  assert.equal(unrelated.status, 'blocked');
});
```

```sh
npm install --save-dev tsx
npx tsx --test src/security/policy.test.ts
```

### Supply the context a request needs

Use the page's origin for `'self'`, and pass `redirectCount: 0` when the request has not redirected. For script checks, supply request nonce and integrity information, whether the script was parser-inserted, and the rendered policy nonce when relevant. An explicit empty nonce or integrity list means the request has none. An omitted value means the library may lack enough information.

Check `result.status` explicitly. An `indeterminate` decision means the package cannot settle the check with the available context.

## Use Vitest or Jest

In an existing TypeScript test file, register `cspMatchers` with your runner's `expect.extend`. The example below uses Vitest. For Jest, use `expect` and `test` from `@jest/globals`.

For Vitest, add the following once as `csp/vitest.d.ts` and include it in your project's `tsconfig.json`. The CLI starter creates this file for you. This follows [Vitest's custom matcher type setup](https://vitest.dev/guide/extending-matchers.html).

```ts
import 'vitest';
import type { CspAssertions } from '@jamesbrightman/pretty-csp/testing';

declare module 'vitest' {
  interface Assertion<T> extends CspAssertions<T> {}
  interface AsymmetricMatchersContaining extends CspAssertions {}
}
```

```ts
import { expect, test } from 'vitest';
import { cspMatchers, cspSnapshot } from '@jamesbrightman/pretty-csp/testing';
import { policy } from './policy';

expect.extend(cspMatchers);

test('permits catalog images and has no findings above low severity', () => {
  expect(policy).toAllow('img-src', 'https://cdn.example.com/product.jpg', {
    origin: 'https://shop.example.com',
    redirectCount: 0,
  });
  expect(policy).toPassAudit({ maxSeverity: 'low' });
  expect(cspSnapshot(policy)).toMatchSnapshot();
});
```

| Matcher                             | What it checks                                                              |
| ----------------------------------- | --------------------------------------------------------------------------- |
| `toAllow(directive, url, options?)` | The decision is `allowed`.                                                  |
| `toBlock(directive, url, options?)` | The decision is `blocked`.                                                  |
| `toPassAudit({ maxSeverity })`      | No finding exceeds the severity limit, which defaults to `low`.             |
| `toMatchCspSnapshot(expected)`      | The policy's snapshot matches a previously captured `cspSnapshot()` object. |

Both request matchers throw when the result is indeterminate. A snapshot records the merged directives and contributing rule sets. Review a changed snapshot before updating it. The [CLI](cli.md) can save or check a committed JSON snapshot.

Run separate browser checks when deploying a policy. See the [security model](security-model.md) for the limits of request matching and audit results.
