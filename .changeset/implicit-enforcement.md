---
'@jamesbrightman/pretty-csp': minor
---

Breaking change for the 0.x API: remove delivery mode from policy configuration, the CLI starter, and snapshots. Policies are intended for enforcement through the `Content-Security-Policy` response header.

- Remove the `mode` configuration property and the `init --mode` flag. Existing configurations must omit `mode`; it is rejected as an unknown property.
- Remove `policy.headerName`. Set `Content-Security-Policy` explicitly to the value returned by `policy.toHeader()` in server integrations.
- Update CSP snapshots to schema version 2 without a delivery-mode field. Review and regenerate committed snapshots with `pretty-csp snapshot --update` or your test runner's snapshot update command.

Reporting endpoint configuration remains supported for enforced policies.
