---
title: Integrations
description: Connect pretty-csp to a server that owns response headers and script rendering.
---

`pretty-csp` is framework-independent. Integration code must set a response header and pass a fresh nonce into the HTML renderer when the policy uses nonces.

The repository includes a runnable Express integration with a server-level nonce test. The Node, Next.js, and Vite examples are snippets, not browser-verified framework applications. None of these checks establishes general browser conformance, and frameworks or third-party scripts may require more directives.

## Node HTTP server

If a policy includes `sourceExpressions.nonce`, generate a fresh nonce inside the request handler. Pass it to both `toHeader()` and the HTML renderer.

```js
import { createServer } from 'node:http';
import {
  definePolicy,
  generateNonce,
  sourceExpressions,
} from '@jamesbrightman/pretty-csp';

const policy = definePolicy({
  base: {
    default: [sourceExpressions.self],
    scripts: [sourceExpressions.nonce],
    objects: [sourceExpressions.none],
  },
  mode: 'report-only',
});

createServer((_request, response) => {
  const nonce = generateNonce();
  response.setHeader(policy.headerName, policy.toHeader({ nonce }));
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(
    `<!doctype html><title>CSP example</title>
    <body><script nonce="${nonce}">document.body.textContent = 'Catalog loaded';</script></body>`,
  );
}).listen(8080, '127.0.0.1');
```

After building the package, save the example as `server.mjs` in the repository root and run `node server.mjs`. Open `http://127.0.0.1:8080/` and inspect the response. The nonce in `script-src` should match the script's nonce and change on every response.

If you configure `reporting: { to: 'csp' }`, the policy includes `report-to csp`. Your application also needs a matching `Reporting-Endpoints` response header and a receiver for the reports.

## Express

[`examples/express`](https://github.com/JamesBrightman/pretty-csp/tree/main/examples/express) is a runnable Express app with an integration test. Its test checks that the response header nonce matches the HTML and changes across requests. Install and run it using the commands in [examples/README.md](https://github.com/JamesBrightman/pretty-csp/blob/main/examples/README.md).

## Next.js

- [App Router](https://github.com/JamesBrightman/pretty-csp/tree/main/examples/next-app) — set a request/response policy and forward the nonce to rendered scripts.
- [Pages Router](https://github.com/JamesBrightman/pretty-csp/tree/main/examples/next-pages) — pass the nonce through middleware to `_document` and `NextScript`.

Both examples need dynamically rendered responses to use per-request nonces.

These are currently integration snippets rather than complete runnable Next.js projects. The planned [V2 compatibility work](https://github.com/JamesBrightman/pretty-csp/blob/main/PLAN.md#v2-browser-grounded-compatibility-and-integrations-planned) will turn the App and Pages examples into runnable projects and verify nonce/header behavior in a declared browser matrix.

## Vite SSR

[`examples/vite-ssr/csp.mjs`](https://github.com/JamesBrightman/pretty-csp/blob/main/examples/vite-ssr/csp.mjs) shows how an existing SSR server can set the response header and pass a nonce to its HTML template.

This is also a snippet today. V2 plans a runnable Vite SSR app and browser checks for header and nonce behavior.

## Roll out carefully

Start in report-only mode, inspect browser reports, and verify the policy in your target browsers before enforcement. See [the security model](security-model.md) for limits on what the helper can determine.
