import { definePolicy, generateNonce, k } from 'pretty-csp';

const policy = definePolicy({
  base: {
    default: [k.self],
    scripts: [k.nonce, k.strictDynamic],
    objects: [k.none],
    baseUri: [k.self],
    frameAncestors: [k.none],
  },
});

// Place inside an existing Vite SSR server request handler after rendering the
// app. The template renderer must use the same nonce for every script it emits.
export function applyCsp(response, renderHtml) {
  const nonce = generateNonce();
  response.setHeader(policy.headerName, policy.toHeader({ nonce }));
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(renderHtml({ nonce }));
}
