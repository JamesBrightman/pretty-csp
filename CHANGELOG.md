# pretty-csp

## 0.1.0

First public release as `@jamesbrightman/pretty-csp`. The installed command is `pretty-csp`.

### Minor Changes

- 375b504: Expose `sourceExpressions` and named helpers for risky keywords and hashes in the first public API.
- Generate reviewable policy and rule-set files from supported CSP headers. Group hosts by registrable domain, preview with `--dry-run`, and use report-only mode by default.
- e97e9cb: Add an experimental CSP policy core, matching, audit, migration helpers, testing utilities, and CLI.
