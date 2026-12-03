---
'@jamesbrightman/pretty-csp': minor
---

Breaking change for the 0.x API: remove the CSP header importer, the `pretty-csp import` command, and the `importHeader`, `serializeImportedPolicy`, and `importedPolicyToDraft` exports. Define policies with `definePolicy()` and reusable rule sets instead. Violation report replay remains available for testing a policy.
