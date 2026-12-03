# Release setup

## First release

Prepare the version with Changesets and review the changelog. Run formatting, lint, type checks, coverage, and the package build. Pack the package and install the tarball in a separate project to check both JavaScript entry points, the TypeScript declarations, and the CLI.

Once the tarball is reviewed, sign in to npm with the intended maintainer account and publish that file. npm requires two-factor authentication for the first interactive publish. See [npm's first publish instructions](https://docs.npmjs.com/creating-and-publishing-unscoped-public-packages/).

```sh
npm login
npm publish ./jamesbrightman-pretty-csp-0.1.0.tgz --access public
```

Confirm that npm lists the intended version of `@jamesbrightman/pretty-csp` and that a fresh install works. Push a tag for the reviewed release commit after the registry confirms the publish.

## Subsequent releases

The manual workflow at `.github/workflows/publish.yml` runs checks and publishes with provenance. Configure [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) after the package exists:

1. In the npm package's Trusted Publisher settings, select GitHub Actions. Set the GitHub owner to `JamesBrightman`, the repository to `pretty-csp`, the workflow filename to `publish.yml`, and the environment to `npm-production`. Enable direct publishing for this workflow.
2. In GitHub, restrict `npm-production` deployments to `main` and set any required reviewers.
3. Prepare and merge a reviewed Changesets release. Run **Publish to npm** from `main` and enter `publish` for confirmation.

The workflow uses GitHub OIDC with no long-lived npm token. The npm configuration is a separate account step.

## Product readiness boundary

A successful npm release does not establish browser equivalence or framework compatibility. [V2 browser verification](PLAN.md#v2-browser-grounded-compatibility-and-integrations-planned) remains open. Describe request matching as conservative and the Next.js and Vite files as integration examples.
