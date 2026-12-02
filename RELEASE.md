# Release setup

The repository has a manual npm publishing workflow at `.github/workflows/publish.yml`. It builds and runs the full quality checks, then publishes with npm provenance. It is not triggered by pull requests or ordinary pushes.

Before using it:

1. Confirm `pretty-csp` is available to your npm account and configure npm Trusted Publishing for this repository, workflow, and the `npm-production` GitHub environment.
2. Protect the `npm-production` GitHub environment with required reviewers and restrict deployment branches to `main` or release tags.
3. Prepare a reviewed Changesets release and commit the intended package version. The workflow refuses version `0.0.0` and packages still marked private.
4. Run **Publish to npm** manually and enter `publish` for the confirmation input.

The workflow uses GitHub OIDC and `npm publish --provenance`; it does not use a long-lived npm token. The first publish and npm account configuration still require a maintainer to complete those steps.
