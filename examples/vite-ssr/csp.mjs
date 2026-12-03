import {
  definePolicy,
  generateNonce,
  sourceExpressions,
} from '@jamesbrightman/pretty-csp';

const policy = definePolicy({
  base: {
    default: [sourceExpressions.self],
    scripts: [sourceExpressions.nonce, sourceExpressions.strictDynamic],
    objects: [sourceExpressions.none],
    baseUri: [sourceExpressions.self],
    frameAncestors: [sourceExpressions.none],
  },
});

// Place inside an existing Vite SSR server request handler after rendering the
// app. The template renderer must use the same nonce for every script it emits.
export function applyCsp(response, renderHtml) {
  const nonce = generateNonce();
  response.setHeader('Content-Security-Policy', policy.toHeader({ nonce }));
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(renderHtml({ nonce }));
}
