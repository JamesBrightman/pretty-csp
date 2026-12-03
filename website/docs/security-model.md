---
title: Security model
description: Boundaries, uncertainty, and application responsibilities.
---

## The package is a review aid

`pretty-csp` helps express policy data and review its sources. Audit findings are advisory, matching is conservative, and no result proves that a site is secure. Browser parsing and enforcement behavior can depend on context the library does not have.

The current matching implementation has not been established as equivalent to browser enforcement across the supported CSP surface. V2 plans a Chromium-first compatibility matrix and browser fixtures; until those are implemented, treat matching results as library analysis rather than a browser guarantee. See the [V2 plan](https://github.com/JamesBrightman/pretty-csp/blob/main/PLAN.md#v2-browser-grounded-compatibility-and-integrations-planned).

## Treat uncertainty explicitly

`policy.allows(directive, url, options)` can return `allowed`, `blocked`, or `indeterminate`. Nonces, integrity metadata, parser behavior, redirects, origins, and ancestor context affect browser decisions. Supply relevant context and keep indeterminate results visible in your application or tests.

`policy.check()` replays supported reports conservatively. Reports may omit information needed to reproduce the browser decision. Unsupported data should remain a review item rather than being treated as a pass.

## Application responsibilities

- Set the actual response header in the server or edge runtime.
- Generate a fresh nonce per response and propagate it to the intended scripts.
- Do not reuse HTML and a nonce between requests.
- Configure reporting endpoints separately.
- Start with report-only policies and inspect reports in supported browsers.
- Review every imported or generated policy before enabling enforcement.

Pretty-printed policy output is for display, not an HTTP header. See [integration examples](integrations.md) and the [release plan](https://github.com/JamesBrightman/pretty-csp/blob/main/RELEASE.md).
