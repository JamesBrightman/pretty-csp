import { createServer } from 'node:http';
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

createServer((_request, response) => {
  const nonce = generateNonce();
  response.setHeader('Content-Security-Policy', policy.toHeader({ nonce }));
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(
    `<!doctype html><html><body><h1>pretty-csp</h1><script nonce="${nonce}">document.body.dataset.ready = 'true';</script></body></html>`,
  );
}).listen(3000);
