# Design decisions and open questions

These are planning decisions, subject to validation against the CSP specification and browser behavior before implementation.

## Decisions

1. **Conservative matching.** A URL alone cannot determine all CSP decisions. Use allowed, blocked or indeterminate results and accept relevant context such as origin, nonce, integrity, parser metadata and redirect information. Do not present an incomplete simulation as browser-equivalent.
2. **Preserve migration semantics.** Parse syntactically valid insecure sources and unknown directives, then audit them; reject malformed input and header injection. Import must report unsupported or ambiguous cases. Do not discard duplicate directives or empty lists without applying their actual semantics.
3. **Provenance is many-to-many.** Deduplicate rendered sources while retaining every contributing rule set and reason for explanation, diff and audit.
4. **Normalize cautiously.** Do not blindly remove trailing slashes from paths: `/assets` and `/assets/` can match differently. Stable order must not change CSP semantics, including duplicate-directive handling.
5. **Require risk explanations.** `unsafe-inline`, `unsafe-eval` and `unsafe-hashes` need non-empty reasons; validate this at runtime even when inputs bypass TypeScript. Since an unrestricted string type can include a risky keyword, type-level guarantees require a constrained representation or helper API; resolve ergonomics with type tests before committing to signatures.
6. **Respect directive semantics.** Fallback is directive-specific; for example form-action, base-uri and frame-ancestors do not fall back to default-src. Handle script element and attribute directives, `none`, strict-dynamic and nonce/hash interactions explicitly.
7. **Nonce and headers.** Generate cryptographically random nonces with Web Crypto; require and validate a nonce at render time when configured. Reject CR/LF and other header injection. Pretty output is for display only, never a wire header.
8. **Reporting and meta.** `report-to` requires separate Reporting-Endpoints configuration. Meta CSP cannot deliver report-only mode and ignores certain directives; the API must reject unsupported mode and document omissions.
9. **Dependency interpretation.** Zod 4 is an external runtime dependency; core has no Node built-ins or framework dependencies. The brief's zero-dependency wording cannot literally coexist with that requirement unless Zod is bundled, which is not currently planned.
10. **Release safety.** v0 is private and setup-only. npm name availability, account access and trusted publishing remain unverified. Do not publish until those are established.

## Open design work

- Pin the exact public schema and immutable output shapes, including raw directives, empty source lists and reporting configuration.
- Specify source grammar, nonce/hash validation, safe canonicalization and duplicate-directive handling with specification-derived fixtures.
- Define matching context and indeterminate reasons, including redirects and browser differences; determine how matchers expose uncertainty.
- Define audit suppression scope, expiry and result ordering; define conservative diff broadening and risk assessment.
- Decide how CLI executes user TypeScript config and loads a policy from a Git ref without unexpected code execution. Document trust boundaries.
- Specify snapshot format and versioning; test matcher support across Jest and Vitest; define supported report formats and incomplete data handling.
- Review optional generated vendor starters for ongoing accuracy, and ensure generated tests actually run in an empty project.
- Confirm Node support against current toolchain and test browser/edge builds and ESM/CJS declaration resolution.

Reference: [Content Security Policy Level 3](https://www.w3.org/TR/CSP3/), especially directive fallback and matching algorithms, meta delivery and strict-dynamic.
