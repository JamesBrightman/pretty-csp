import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { app } from './app';

test('sets a fresh CSP nonce matching each rendered script', async () => {
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const url = `http://127.0.0.1:${address.port}/`;
    const nonceForResponse = async () => {
      const response = await globalThis.fetch(url);
      assert.equal(response.status, 200);
      const csp = response.headers.get('content-security-policy');
      assert.ok(csp);
      const html = await response.text();
      const nonce = csp?.match(/'nonce-([^']+)'/)?.[1];
      assert.ok(nonce);
      assert.ok(html.includes(`nonce="${nonce}"`));
      assert.match(csp, /object-src 'none'/);
      return nonce;
    };
    const first = await nonceForResponse();
    const second = await nonceForResponse();
    assert.notEqual(first, second);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
