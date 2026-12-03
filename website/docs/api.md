---
title: API reference
description: Create, extend, inspect, and test a policy with the pretty-csp API.
---

Examples that use `policy` or `imageCdn` import the values from [Getting started](getting-started.md#write-a-policy). The relative imports below assume the example code is beside your policy module; adjust them to your own file locations.

## Build and compose

| API                                           | Use it to                                                                                                                                       |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `defineRuleSet(input)`                        | Validate a named group of permissions. Provide `name`, `purpose`, and `rules`. Add `owner`, `docs`, `tags`, `reviewBy`, or `enabled` as needed. |
| `definePolicy({ base, ruleSets, reporting })` | Validate configuration and create an immutable `Policy` for the `Content-Security-Policy` response header.                                      |
| `policy.withRuleSet(ruleSetOrArray)`          | Return a policy with one or several additional rule sets. Names must be unique across the policy and the entire array.                          |
| `policy.without(name)`                        | Return a policy with that rule set removed.                                                                                                     |
| `policy.config`                               | Read the normalized configuration, including rule-set metadata and disabled rule sets.                                                          |

```ts
import { defineRuleSet } from '@jamesbrightman/pretty-csp';
import { policy } from './policy';

const inventory = defineRuleSet({
  name: 'Inventory API',
  purpose: 'Fetch stock levels',
  owner: 'shop',
  rules: { connect: ['https://inventory.example.com'] },
});

const orders = defineRuleSet({
  name: 'Orders API',
  purpose: 'Submit orders',
  owner: 'shop',
  rules: { connect: ['https://orders.example.com'] },
});

const withServices = policy.withRuleSet([inventory, orders]);
const withoutCdn = withServices.without('Image CDN');
```

Single rule sets still work with `policy.withRuleSet(inventory)`. Arrays can be readonly or use normal spread syntax, such as `policy.withRuleSet([...sharedRuleSets, inventory])`. The entire addition is validated together; an invalid rule set or duplicate name rejects the update and leaves the original policy unchanged.

Friendly keys include `default` for `default-src`, `scripts` for `script-src`, `images` for `img-src`, and `connect` for `connect-src`. The `baseDirectives` and `resourceDirectives` exports list these mappings. To use a supported directive that has no friendly key, pass its CSP name in `base.directives` or `rules.directives`. For example, `rules: { directives: { 'style-src-elem': ['https://assets.example.com'] } }`.

Import source keywords directly from the package:

```ts
import { definePolicy, SELF, NONE } from '@jamesbrightman/pretty-csp';

const policy = definePolicy({
  base: { default: [SELF], objects: [NONE] },
});
```

| Export             | CSP value                                                         |
| ------------------ | ----------------------------------------------------------------- |
| `SELF`             | `'self'`                                                          |
| `NONE`             | `'none'`                                                          |
| `NONCE`            | A placeholder replaced when rendering with `toHeader({ nonce })`. |
| `STRICT_DYNAMIC`   | `'strict-dynamic'`                                                |
| `REPORT_SAMPLE`    | `'report-sample'`                                                 |
| `WASM_UNSAFE_EVAL` | `'wasm-unsafe-eval'`                                              |

Use `unsafeInline({ reason })`, `unsafeEval({ reason })`, or `unsafeHashes({ reason })` to document a legacy exception. These functions require an explanation. `cspHash(algorithm, digest)` formats a hash expression from an existing base64 digest. Compute the digest separately from the exact bytes of the intended script or style.

For dynamic input, use `policyConfigSchema.safeParse(input)` or `ruleSetSchema.safeParse(input)` to collect validation issues. Use `PolicyConfig` and `RuleSetInput` for input types, `NormalizedPolicyConfig` and `RuleSet` for validated shapes, and `sourceEntrySchema`, `rulesSchema`, or `baseSchema` to validate individual pieces.

## Render and inspect

| API                         | What it returns                                                                                                      |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `policy.toHeader(options?)` | The header value. Pass `{ nonce }` when the policy uses the nonce placeholder. Use `{ pretty: true }` for logs only. |
| `policy.toObject()`         | Merged directives keyed by CSP name, with deduplicated source lists.                                                 |
| `policy.explain()`          | Rows with `directive`, `source`, `ruleSet`, and an optional per-source `reason`.                                     |
| `generateNonce()`           | A fresh random base64 nonce. Use the same value in the header and intended script elements for one response.         |

For example, `policy.toObject()['img-src']` lists the effective image source tokens, while `policy.explain().filter((row) => row.directive === 'img-src')` shows where each one came from. See [server integrations](integrations.md) for attaching a header and rendering a nonce.

## Audit

`audit(policy, options?)` lists findings with a rule ID, severity, explanation, and suggested fix. Findings are advisory and do not establish how a browser will enforce the policy.

```ts
import { audit, type AuditRule } from '@jamesbrightman/pretty-csp';
import { policy } from './policy';

const requireDocs: AuditRule = {
  id: 'team-docs-link',
  check(current) {
    return current.config.ruleSets
      .filter((ruleSet) => ruleSet.enabled && !ruleSet.docs)
      .map((ruleSet) => ({
        ruleId: 'team-docs-link',
        severity: 'low',
        ruleSet: ruleSet.name,
        message: 'This rule set is missing a documentation link.',
        fix: 'Set docs to the feature documentation URL.',
      }));
  },
};
console.table(audit(policy, { rules: [requireDocs] }));
```

Use `rules` to add custom checks alongside built-in ones. A `suppressions` entry requires a `ruleId`, `ruleSet`, and a written `reason`. It applies only to findings matching that rule and rule set.

## Check requests

`policy.allows(directive, url, options?)` returns `allowed`, `blocked`, or `indeterminate` in `status`, with the effective directive, matched source, and contributors when available. `matchPolicy(directives, directive, url, options?)` also accepts a directive map directly. Use the [testing guide](testing.md) for request context and examples.

For example, check whether an image from another origin is permitted:

```ts
import { policy } from './policy';

const result = policy.allows(
  'img-src',
  'https://other.example.com/banner.png',
  {
    origin: 'https://shop.example.com',
    redirectCount: 0,
  },
);

console.log(result.status); // blocked
```

## Test a policy

Import `cspMatchers` and `cspSnapshot` from `@jamesbrightman/pretty-csp/testing`. Register the matchers with Vitest or Jest, or use the snapshot object with your runner's built-in snapshot support. See [Testing policies](testing.md).
