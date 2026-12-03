---
title: Security model
description: Boundaries, uncertainty, and application responsibilities.
---

## The package is a review aid

`pretty-csp` helps express policy data and review its sources. Audit findings are advisory, matching is conservative, and no result proves that a site is secure. Browser parsing and enforcement behavior can depend on context the library does not have.

Use request checks for policy assertions alongside integration tests in the browsers your application supports.

## Treat uncertainty explicitly

`policy.allows(directive, url, options)` can return `allowed`, `blocked`, or `indeterminate`. Nonces, integrity metadata, parser behavior, redirects, origins, and ancestor context affect browser decisions. Supply relevant context and keep indeterminate results visible in your application or tests.

## Application responsibilities

- Set the actual response header in the server or edge runtime.
- Generate a fresh nonce per response and propagate it to the intended scripts.
- Do not reuse HTML and a nonce between requests.
- Configure reporting endpoints separately.
- Test the policy in supported browsers before deploying it to production.
- Review every policy before enabling enforcement.

Pretty-printed policy output is for display, not an HTTP header. Send `policy.toHeader()` as the `Content-Security-Policy` response header; see the [integration examples](integrations.md).
