---
'@jamesbrightman/pretty-csp': minor
---

Breaking change for the 0.x API: remove policy comparison, violation-report replay, and HTML meta output.

- Remove `diffPolicies`, `PolicyDiff`, and `PolicyChange`, and the `pretty-csp diff` command. Review policy changes through snapshots and version control instead.
- Remove `policy.check()`, `parseViolationReports`, `replayReports`, `ViolationReport`, and `ReplayResult`, and the `pretty-csp check-reports` command. Use `policy.allows()` or the request matchers to test explicit requests.
- Remove `policy.toMetaContent()`. Deliver policies through response headers using `policy.headerName` and `policy.toHeader()`.

Policy creation, reusable rule sets, explanations, request matching, audits, snapshots, report-only mode, and reporting endpoint configuration remain supported.
