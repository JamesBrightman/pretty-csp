import type { ServerResponse } from 'node:http';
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
    baseUri: [SELF],
    frameAncestors: [NONE],
  },
});

// Place inside an existing Vite SSR server request handler after rendering the
// app. The template renderer must use the same nonce for every script it emits.
export function applyCsp(
  response: ServerResponse,
  renderHtml: (context: { nonce: string }) => string,
) {
  const nonce = generateNonce();
  response.setHeader('Content-Security-Policy', policy.toHeader({ nonce }));
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(renderHtml({ nonce }));
}
