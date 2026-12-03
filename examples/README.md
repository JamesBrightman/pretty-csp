# Integration examples

Node and Express are runnable examples; Next and Vite SSR are integration snippets, not complete framework applications. These server examples use the current public API and a fresh nonce per response. The React example generates a static hosting header without nonces. Build the package first with `pnpm build`. Do not cache nonce-based HTML or CSP headers across requests with a reused nonce.

- `node/server.ts` is a small standalone Node HTTP server. Run `pnpm exec tsx examples/node/server.ts` after building; visit http://localhost:3000.
- `express/` is an isolated Express application with its own dependencies and HTTP integration test. From the repository root, build first, then run `pnpm --dir examples/express install --ignore-workspace`, `pnpm --dir examples/express --ignore-workspace test`, and `pnpm --dir examples/express --ignore-workspace start`. The test verifies the CSP nonce matches the HTML and changes for each request.
- `next-app/` shows request/response CSP and nonce handling for an App Router project. Put the files in the corresponding project paths. Next versions that use `middleware.ts` need the appropriate entry-point name. Routes must be dynamically rendered for per-request nonces.
- `next-pages/` illustrates forwarding a nonce to `NextScript` in a Pages Router `_document`; the included middleware and policy can be copied into a Pages Router project. Pages must be rendered on request, not pre-rendered as static HTML.
- [`react/`](react/README.md) shows how a plain client-rendered React app can generate a Netlify `_headers` file after its production build. It uses same-origin external scripts and styles, without per-request nonces. This is a build script to copy into an existing app, not a complete React project.
- `vite-ssr/` shows where an existing Vite SSR server sets the header and passes the nonce into its HTML template. The template must attach the same nonce to scripts it emits.

Framework versions, development tooling and third-party resources may require additional policy directives. Verify the enforced policy and check browser violations in a test environment before production deployment. These snippets are not browser-verified framework applications; run your own integration tests in the target runtime.
