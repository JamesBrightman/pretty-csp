import { createServer } from 'node:http';
import { definePolicy, generateNonce, k } from '../../dist/index.js';

const policy = definePolicy({
  base: {
    default: [k.self],
    scripts: [k.nonce, k.strictDynamic],
    objects: [k.none],
    baseUri: [k.self],
    frameAncestors: [k.none],
  },
});

createServer((_request, response) => {
  const nonce = generateNonce();
  response.setHeader(policy.headerName, policy.toHeader({ nonce }));
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(
    `<!doctype html><html><body><h1>pretty-csp</h1><script nonce="${nonce}">document.body.dataset.ready = 'true';</script></body></html>`,
  );
}).listen(3000);
