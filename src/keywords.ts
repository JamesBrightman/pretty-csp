/** Allow resources from the protected document's origin. */
export const SELF = "'self'";
/** Block all resources for a directive. */
export const NONE = "'none'";
/** Replaced with the per-response nonce passed to toHeader({ nonce }). */
export const NONCE = "'nonce-{nonce}'";
/** Propagate trust from nonce- or hash-authorized scripts. */
export const STRICT_DYNAMIC = "'strict-dynamic'";
/** Include code samples in applicable violation reports. */
export const REPORT_SAMPLE = "'report-sample'";
/** Permit WebAssembly compilation without general JavaScript evaluation. */
export const WASM_UNSAFE_EVAL = "'wasm-unsafe-eval'";
/** Use Web Crypto to create a fresh, unpredictable per-response nonce. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

/** Permit inline code; weakens XSS protection unless ignored by a nonce or hash. */
export const unsafeInline = ({ reason }: { reason: string }) => ({
  source: "'unsafe-inline'",
  reason,
});
/** Permit dynamic JavaScript evaluation; increases XSS risk. */
export const unsafeEval = ({ reason }: { reason: string }) => ({
  source: "'unsafe-eval'",
  reason,
});
/** Permit hashes for inline handlers; can weaken protection. */
export const unsafeHashes = ({ reason }: { reason: string }) => ({
  source: "'unsafe-hashes'",
  reason,
});
/** Create a CSP hash source expression. */
export const cspHash = (
  algorithm: 'sha256' | 'sha384' | 'sha512',
  digest: string,
) => `'${algorithm}-${digest}'`;
