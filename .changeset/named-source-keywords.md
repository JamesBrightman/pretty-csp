---
'@jamesbrightman/pretty-csp': minor
---

Breaking change for the 0.x API: replace the `sourceExpressions` object with named uppercase keyword exports. Import the constants you use directly from `@jamesbrightman/pretty-csp`.

| Previous expression                | Named export       |
| ---------------------------------- | ------------------ |
| `sourceExpressions.self`           | `SELF`             |
| `sourceExpressions.none`           | `NONE`             |
| `sourceExpressions.nonce`          | `NONCE`            |
| `sourceExpressions.strictDynamic`  | `STRICT_DYNAMIC`   |
| `sourceExpressions.reportSample`   | `REPORT_SAMPLE`    |
| `sourceExpressions.wasmUnsafeEval` | `WASM_UNSAFE_EVAL` |

Use `NONCE` in place of the low-level `NONCE_PLACEHOLDER` export as well. It still requires a per-response nonce when rendering a header. The generated CSP values are unchanged. Functions such as `generateNonce()`, `unsafeInline({ reason })`, `unsafeEval({ reason })`, `unsafeHashes({ reason })`, and `cspHash()` retain their names and behaviour.
