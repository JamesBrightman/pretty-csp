# pretty-csp

A work-in-progress TypeScript library for expressing Content Security Policies as documented rule sets and reviewing their merged permissions. This package is private and not yet ready to publish or use as a security assurance tool. See [PLAN.md](PLAN.md) and [DECISIONS.md](DECISIONS.md).

## Current API

```ts
import {
  definePolicy,
  defineRuleSet,
  k,
  generateNonce,
  audit,
} from 'pretty-csp';

const assets = defineRuleSet({
  name: 'Assets CDN',
  purpose: 'Serve site images',
  owner: 'web',
  rules: { images: ['https://cdn.example.com'] },
});
const policy = definePolicy({
  base: {
    default: [k.self],
    scripts: [k.self, k.nonce, k.strictDynamic],
    objects: [k.none],
    baseUri: [k.self],
    frameAncestors: [k.none],
  },
  ruleSets: [assets],
  mode: 'report-only',
});
const nonce = generateNonce(); // Generate a fresh nonce for each response.
const headerName = policy.headerName;
const headerValue = policy.toHeader({ nonce });
const rows = policy.explain();
const findings = audit(policy);
```

The application must set the header, propagate the nonce to permitted scripts, and configure reporting endpoints separately. Pretty-printed output is for display, not an HTTP header. Audit findings are advisory, not proof of safety.

`policy.allows(directive, url, options)` returns `allowed`, `blocked`, or `indeterminate`. Nonce, integrity, parser, origin, redirect and ancestor context can affect a browser's result; callers must handle uncertainty. `policy.check()` replays supported violation reports conservatively. `diffPolicies()` compares source attribution and reports a conservative risk assessment. The `pretty-csp/testing` export provides matchers and a snapshot representation for Jest or Vitest.

The experimental CLI supports `init --yes`, `print`, `explain`, `audit`, `snapshot`, `diff --base`, `import` and `check-reports`. JavaScript and TypeScript configuration files are executable code and must be trusted. The diff command reads a committed snapshot from the base Git ref instead of executing its configuration. Import preserves header tokens and can emit a supported draft; it does not yet generate grouped rule-set files. The starter uses defaults rather than interactive questions, and `--dry-run` and `--force` control file creation.

Source validation currently rejects some otherwise valid ASCII-case variants of CSP keywords and schemes. Raw directives are limited to supported source-list directives to avoid silently changing unknown directive semantics. The token-level importer retains unsupported directives for manual review. Runtime validation is the security boundary for dynamic values; literal risky keywords passed through the builder receive additional TypeScript checks.

## Development

Use Node.js 20 or newer and pnpm 10.17.1.

```sh
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm build
```

Open release work includes full CSP grammar and browser conformance, complete audit rules and semantic diff, full migration and interactive CLI scaffolding, browser-verified framework examples, documentation, and passing all coverage gates. The npm name and publishing access remain unverified.
