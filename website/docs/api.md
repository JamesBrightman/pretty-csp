---
title: API reference
description: Build, render, inspect, and migrate a policy with the pretty-csp API.
---

Examples that use `policy` or `imageCdn` import the values from [Getting started](getting-started.md#write-a-policy).

## Build and compose

| API                                                 | Use it to                                                                                                                                       |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `defineRuleSet(input)`                              | Validate a named group of permissions. Provide `name`, `purpose`, and `rules`. Add `owner`, `docs`, `tags`, `reviewBy`, or `enabled` as needed. |
| `definePolicy({ base, ruleSets, mode, reporting })` | Validate configuration and create an immutable `Policy`. Use `mode: 'report-only'` for a trial. The default is `'enforce'`.                     |
| `policy.withRuleSet(ruleSet)`                       | Return a policy with the additional rule set. Names must be unique.                                                                             |
| `policy.without(name)`                              | Return a policy with that rule set removed.                                                                                                     |
| `policy.config`                                     | Read the normalized configuration, including rule-set metadata and disabled rule sets.                                                          |

```js
import { defineRuleSet } from '@jamesbrightman/pretty-csp';
import { policy } from './policy.mjs';

const inventory = defineRuleSet({
  name: 'Inventory API',
  purpose: 'Fetch stock levels',
  owner: 'shop',
  rules: { connect: ['https://inventory.example.com'] },
});

const withInventory = policy.withRuleSet(inventory);
const withoutCdn = withInventory.without('Image CDN');
```

Friendly keys include `default` for `default-src`, `scripts` for `script-src`, `images` for `img-src`, and `connect` for `connect-src`. The `baseDirectives` and `resourceDirectives` exports list these mappings. To use a supported directive that has no friendly key, pass its CSP name in `base.directives` or `rules.directives`. For example, `rules: { directives: { 'style-src-elem': ['https://assets.example.com'] } }`.

`sourceExpressions` provides constants such as `self`, `none`, `nonce`, and `strictDynamic`. Use `unsafeInline({ reason })`, `unsafeEval({ reason })`, or `unsafeHashes({ reason })` to document a legacy exception. `cspHash(algorithm, digest)` formats a hash expression from an existing base64 digest. Compute the digest separately from the exact bytes of the intended script or style.

For dynamic input, use `policyConfigSchema.safeParse(input)` or `ruleSetSchema.safeParse(input)` to collect validation issues. Use `PolicyConfig` and `RuleSetInput` for input types, `NormalizedPolicyConfig` and `RuleSet` for validated shapes, and `sourceEntrySchema`, `rulesSchema`, or `baseSchema` to validate individual pieces.

## Render and inspect

| API                              | What it returns                                                                                                                                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `policy.headerName`              | `Content-Security-Policy` in enforce mode or `Content-Security-Policy-Report-Only` in report-only mode.                                                                             |
| `policy.toHeader(options?)`      | The header value. Pass `{ nonce }` when the policy uses the nonce placeholder. Use `{ pretty: true }` for logs only.                                                                |
| `policy.toObject()`              | Merged directives keyed by CSP name, with deduplicated source lists.                                                                                                                |
| `policy.explain()`               | Rows with `directive`, `source`, `ruleSet`, and an optional per-source `reason`.                                                                                                    |
| `policy.toMetaContent(options?)` | Content for an enforcing CSP meta element. The method rejects report-only mode and omits directives unavailable in this form, including `frame-ancestors` and reporting directives. |
| `generateNonce()`                | A fresh random base64 nonce. Use the same value in the header and intended script elements for one response.                                                                        |

For example, `policy.toObject()['img-src']` lists the effective image source tokens, while `policy.explain().filter((row) => row.directive === 'img-src')` shows where each one came from. See [server integrations](integrations.md) for attaching a header and rendering a nonce.

## Audit and diff

`audit(policy, options?)` lists findings with a rule ID, severity, explanation, and suggested fix. `diffPolicies(before, after)` compares directive contributions and delivery mode and returns a conservative risk assessment. Neither result establishes how a browser will enforce the policy.

```js
import { audit, diffPolicies } from '@jamesbrightman/pretty-csp';
import { policy } from './policy.mjs';

const candidate = policy.without('Image CDN');
console.table(diffPolicies(policy, candidate).changes);
// The Image CDN contribution to img-src is removed.

const requireDocs = {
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

## Check requests and replay reports

`policy.allows(directive, url, options?)` returns `allowed`, `blocked`, or `indeterminate` in `status`, with the effective directive, matched source, and contributors when available. `matchPolicy(directives, directive, url, options?)` also accepts a directive map directly. Use the [testing guide](testing.md) for request context and examples.

`policy.check(input)` accepts supported browser CSP reports and Sentry CSP events as JSON text or objects. It returns a normalized report and a decision for each entry. For example, this replays an image request from a different origin against the starter policy.

```js
import { policy } from './policy.mjs';

const [replay] = policy.check({
  'csp-report': {
    'effective-directive': 'img-src',
    'blocked-uri': 'https://other.example.com/banner.png',
    'document-uri': 'https://shop.example.com/products',
  },
});

console.log(replay.result.status); // blocked
```

Use `parseViolationReports(input)` to normalize individual reports or arrays and `replayReports(directives, reports)` to replay normalized reports against a directive map. Reports can omit request context, so keep indeterminate results visible for review.

## Import a header

`importHeader(value)` parses one header into directives with source tokens and warnings. It retains unknown directives, empty lists, and duplicate directives for review. `serializeImportedPolicy(parsed)` writes the tokenized form back with normalized spacing. `importedPolicyToDraft(parsed)` returns a builder configuration for supported syntax and rejects constructs it cannot represent.

```js
import {
  definePolicy,
  importHeader,
  importedPolicyToDraft,
} from '@jamesbrightman/pretty-csp';

const parsed = importHeader(
  "default-src 'self'; img-src https://cdn.example.com",
);
const draft = importedPolicyToDraft(parsed);
const policy = definePolicy({ ...draft, mode: 'report-only' });
console.log(policy.headerName, policy.toHeader());
```

To generate editable files grouped by domain, use the [CLI importer](cli.md#import-an-existing-policy).

## Test a policy

Import `cspMatchers` and `cspSnapshot` from `@jamesbrightman/pretty-csp/testing`. Register the matchers with Vitest or Jest, or use the snapshot object with your runner's built-in snapshot support. See [Testing policies](testing.md).
