import { createServer } from 'node:http';
import {
  definePolicy,
  generateNonce,
  sourceExpressions,
} from '../../dist/index.js';

const policy = definePolicy({
  base: {
    default: [sourceExpressions.self],
    scripts: [sourceExpressions.nonce, sourceExpressions.strictDynamic],
    objects: [sourceExpressions.none],
    baseUri: [sourceExpressions.self],
    frameAncestors: [sourceExpressions.none],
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
