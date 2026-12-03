---
title: Concepts
description: Learn how readable, extendable, and testable policies work.
---

## Readable through purpose and attribution

A policy combines a site-wide **base** and named **rule sets**. The base is where defaults and site-wide directives such as `object-src` and `frame-ancestors` belong. A rule set groups permissions needed for one feature or service. Give it a name and purpose, and record an owner so reviewers know who to ask.

These are code concepts, not required files. Keep the base and every rule set in one `.ts` module, or import rule sets from separate modules. A policy can also use only `base`. See [Files and project structure](files.md) for the minimum setup and the optional `init` layout.

`pretty-csp` merges sources by directive and removes duplicate values from the header. `policy.explain()` keeps a row for each contribution, so two rule sets that allow the same host can both be found. An annotated entry such as `{ source: 'https://cdn.example.com', reason: 'Product images' }` adds a per-source reason to that row. Find rule-set metadata in `policy.config.ruleSets`.

## Extendable through composition

Reuse rule sets across policies. Add one with `policy.withRuleSet(ruleSet)`, add several with `policy.withRuleSet([imageCdn, appApi])`, or remove one by name with `policy.without(name)`. Use array spreading to combine reusable collections: `policy.withRuleSet([...sharedRuleSets, appApi])`. These methods return a new policy. A rule set with `enabled: false` stays in configuration and contributes no sources to the merged policy.

Rule sets add sources to a directive. If two rule sets contribute the same source, removing one leaves the source contributed by the other. A defined `img-src` also takes precedence over the browser's `default-src` fallback for images. Include `'self'` in the explicit image list if same-origin images still need to load. See the [CSP specification on default sources](https://www.w3.org/TR/CSP3/#directive-default-src).

Teams can extend policy review with [custom audit rules](api.md#audit). For example, require each rule set to link to its internal documentation.

## Testable through assertions and review

`policy.allows()` checks a particular request against the merged policy. Pass the relevant request context and handle `indeterminate` when the package cannot decide. [Tests, snapshots, and audit findings](testing.md) answer different review questions.

- A request test asks whether a needed URL is allowed or an unrelated URL is blocked.
- A snapshot records the directives and their contributors so policy changes appear in code review.
- An audit highlights patterns that need review.

See the [security model](security-model.md) for what still needs browser verification.
