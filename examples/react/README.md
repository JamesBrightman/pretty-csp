# Plain React: static hosting

This is a build-time CSP integration for an existing client-rendered React app, such as a Vite React project. It does not include a React application or start a server. React components stay unchanged; the static host sends the CSP response header.

1. Install `@jamesbrightman/pretty-csp` and add `tsx` as a dev dependency in your app.
2. Copy `policy.ts` and `write-headers.ts` into a directory of your choice, keeping them together so the import resolves.
3. Run the script after your normal production build, from your app's root. For example, if copied into `scripts/csp/`, set your build command to `vite build && tsx scripts/csp/write-headers.ts`.
4. Deploy Vite's `dist/` directory to Netlify. Its [`_headers` format](https://docs.netlify.com/manage/routing/headers/) configures the response header for static files. Other hosts need their own header configuration.

`dist/` must already exist; change the output path if your app uses a different build directory. The script writes `dist/_headers`, so merge it with any existing `_headers` generation rather than overwriting other headers. This does not configure Vite's dev or preview server, or Netlify functions.

The policy allows same-origin external JavaScript and CSS bundles. Add explicit rules for any external APIs or assets. Inline scripts and styles are blocked. No nonce is needed for this example; never reuse a build-time nonce for a static site. Do not import the generator into browser components.
