# Contributing

Use Node.js 20 or newer and pnpm 10.17.1. Run `pnpm install --frozen-lockfile` to install development dependencies and enable the local Git hooks.

## Commit messages

Every new commit must follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```text
type(scope): description
```

The scope is optional. Use a lowercase type from `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, or `test`, followed by a short description.

```text
feat(api): support several rule sets in one call
fix(cli): print help successfully
docs: clarify policy file locations
```

Mark a breaking change with `!` after the type or scope, or a `BREAKING CHANGE:` footer describing the migration. Changesets still record package release notes and version changes separately.

Husky runs commitlint before creating a commit. To check an existing commit manually, run `pnpm exec commitlint --last --verbose`.

The **Conventional commits** CI check validates every commit introduced since this policy began. It also validates PR titles so squash commits use the same format. The check is required on `main`: push a feature branch, wait for it to pass, then merge using squash or rebase. Merge commits are blocked so GitHub cannot generate a message outside the convention. Existing history is excluded and should not be rewritten for this policy.

## Local checks

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test:coverage
pnpm build
pnpm docs:build
```

The [maintainer release guide](RELEASE.md) covers package verification and publishing.
