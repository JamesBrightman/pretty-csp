---
title: Integrations
description: Use pretty-csp with Node, Express, Next.js, or a plain React app.
---

Create a policy, then send `policy.toHeader()` as the **Content-Security-Policy** response header. Choose the example for your application below. Install the package using the [getting started guide](getting-started.md#install).

The policy can live anywhere in your project. These examples keep it beside the integration code for brevity; you can also [import a shared policy](files.md).

## Node {#node-http-server}

Set the header in your HTTP request handler. This example uses a fresh nonce to allow one inline script; the header and script must receive the same nonce.

```ts title="server.ts"
import { createServer } from 'node:http';
import {
  definePolicy,
  generateNonce,
  SELF,
  NONE,
  NONCE,
} from '@jamesbrightman/pretty-csp';

const policy = definePolicy({
  base: { default: [SELF], scripts: [NONCE], objects: [NONE] },
});

createServer((_request, response) => {
  const nonce = generateNonce();
  response.setHeader('Content-Security-Policy', policy.toHeader({ nonce }));
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(`<!doctype html><title>Node example</title>
    <body><script nonce="${nonce}">document.body.textContent = 'Hello';</script></body>`);
}).listen(8080);
```

Save as `server.ts`, install `tsx` with `npm install --save-dev tsx`, then run `npx tsx server.ts`. Open `http://localhost:8080`.

[Repository example: Node server](https://github.com/JamesBrightman/pretty-csp/blob/main/examples/node/server.ts) · [Run instructions](https://github.com/JamesBrightman/pretty-csp/blob/main/examples/README.md)

## Express

Use middleware to set the header before your routes respond. Store the nonce in `res.locals` so your HTML or template can use it.

```ts title="app.ts"
import express from 'express';
import {
  definePolicy,
  generateNonce,
  SELF,
  NONE,
  NONCE,
} from '@jamesbrightman/pretty-csp';

const app = express();
const policy = definePolicy({
  base: { default: [SELF], scripts: [NONCE], objects: [NONE] },
});

app.use((_request, response, next) => {
  const nonce = generateNonce();
  response.locals.cspNonce = nonce;
  response.setHeader('Content-Security-Policy', policy.toHeader({ nonce }));
  next();
});

app.get('/', (_request, response) => {
  response.type('html').send(`<!doctype html><title>Express example</title>
    <body><script nonce="${response.locals.cspNonce}">document.body.textContent = 'Hello';</script></body>`);
});

app.listen(8080);
```

Only the server-generated nonce is interpolated here; escape any user content separately. The repository example includes an HTTP integration test that checks the header and HTML nonces match and change between requests.

[Repository example: Express app and tests](https://github.com/JamesBrightman/pretty-csp/tree/main/examples/express) · [Run instructions](https://github.com/JamesBrightman/pretty-csp/blob/main/examples/README.md)

## Next.js

For the App Router, set the policy on both the forwarded request and the response. Next.js reads the request's CSP to attach the nonce to its framework scripts; the browser enforces the response's CSP.

```ts title="proxy.ts"
import { NextResponse, type NextRequest } from 'next/server';
import {
  definePolicy,
  generateNonce,
  SELF,
  NONE,
  NONCE,
  STRICT_DYNAMIC,
} from '@jamesbrightman/pretty-csp';

const policy = definePolicy({
  base: {
    default: [SELF],
    scripts: [NONCE, STRICT_DYNAMIC],
    objects: [NONE],
  },
});

export function proxy(request: NextRequest) {
  const nonce = generateNonce();
  const csp = policy.toHeader({ nonce });
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}
```

Put `proxy.ts` beside `app/` (or `src/app/`). Older Next.js versions use the filename `middleware.ts` and function name `middleware` instead.

Nonce-based pages must render on every request. In the page or layout, `await connection()` from `next/server` opts into request-time rendering. To nonce your own scripts, read `(await headers()).get('x-nonce')` using `headers` from `next/headers` and pass it to the script's `nonce` attribute. See the [Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy) for rendering and caching details.

This is a starting policy for production scripts. Styles and other resources need rules appropriate to your app; development tooling may also need additional permissions. The repository contains integration snippets for both routers, rather than complete Next.js applications.

[Repository example: App Router](https://github.com/JamesBrightman/pretty-csp/tree/main/examples/next-app) · [Pages Router](https://github.com/JamesBrightman/pretty-csp/tree/main/examples/next-pages)

## React (vanilla)

For a client-rendered React app, configure CSP on the **server or static host that serves `index.html`**. React components cannot set that response header. You do not need to import `pretty-csp` into your browser bundle.

For example, a Vite React app with external JavaScript and CSS bundles can generate a static header at build time. No per-request nonce is needed for this example.

```ts title="src/security/policy.ts"
import { definePolicy, SELF, NONE } from '@jamesbrightman/pretty-csp';

export const policy = definePolicy({
  base: {
    default: [SELF],
    scripts: [SELF],
    styles: [SELF],
    objects: [NONE],
    baseUri: [SELF],
    frameAncestors: [NONE],
  },
});
```

Here is a build script for Netlify's [`_headers` file format](https://docs.netlify.com/manage/routing/headers/). It writes the policy into Vite's build output; other hosts need their own response-header configuration.

```ts title="scripts/write-csp.ts"
import { writeFile } from 'node:fs/promises';
import { policy } from '../src/security/policy';

await writeFile(
  'dist/_headers',
  `/*\n  Content-Security-Policy: ${policy.toHeader()}\n`,
);
```

Install `tsx` as a dev dependency, then run `vite build && tsx scripts/write-csp.ts` in your build command. Deploy `dist/` to Netlify. This header applies to its static files; it is not a configuration for Vite's development server or preview server. If you already generate `_headers`, merge the CSP into that file.

Keep scripts and styles in external files for this policy. Inline scripts, inline styles, external APIs, or image services need explicit permissions. Do not generate a fixed nonce at build time.

[Repository example: React static-host policy and build script](https://github.com/JamesBrightman/pretty-csp/tree/main/examples/react)

These policies are starting points. Check the served HTML response header and test your app's required resources before deploying changes. See the [security model](security-model.md) for what the package can check.
