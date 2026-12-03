---
title: Getting started
description: Build a report-only policy, inspect it, and print its response header.
---

## Install a published version

In a Node.js project, install a version once it is available on the [npm registry](https://www.npmjs.com/package/@jamesbrightman/pretty-csp).

```sh
npm install @jamesbrightman/pretty-csp
```

## Build from source

To try the current checkout, use Node.js 20 or newer and pnpm 10.17.1 from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm build
```

## Write a policy

Save this as `policy.mjs` in the repository root. The base sets a same-origin fallback and explicitly allows same-origin images. A named rule set adds the image CDN and records who owns that permission and why it exists.

```js
import {
  definePolicy,
  defineRuleSet,
  sourceExpressions,
} from '@jamesbrightman/pretty-csp';

export const imageCdn = defineRuleSet({
  name: 'Image CDN',
  purpose: 'Serve product images',
  owner: 'web',
  rules: {
    images: ['https://cdn.example.com'],
  },
});

export const policy = definePolicy({
  base: {
    default: [sourceExpressions.self],
    images: [sourceExpressions.self],
    objects: [sourceExpressions.none],
    baseUri: [sourceExpressions.self],
    frameAncestors: [sourceExpressions.none],
  },
  ruleSets: [imageCdn],
  mode: 'report-only',
});
```

## Read the header and its sources

Run these commands from the repository root using the built CLI. For the npm release, use `npx @jamesbrightman/pretty-csp` in place of `node dist/cli.js`.

```sh
node dist/cli.js print --config policy.mjs
node dist/cli.js explain --config policy.mjs --rule-set "Image CDN"
```

`print` outputs the header value below. `explain` identifies `Image CDN` as the contributor of `https://cdn.example.com` to `img-src`.

```text
base-uri 'self'; default-src 'self'; frame-ancestors 'none'; img-src 'self' https://cdn.example.com; object-src 'none'
```

In code, get the header name from `policy.headerName` and the value from `policy.toHeader()`. This example uses `Content-Security-Policy-Report-Only`, so the browser reports potential violations without enforcing this policy. Your server sets the header and configures reporting separately.

Next, [test which image URLs the policy allows](testing.md), or [set the header in your server](integrations.md#node-http-server).
