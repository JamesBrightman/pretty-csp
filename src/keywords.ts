import { NONCE_PLACEHOLDER } from './schemas';

/** Well-known CSP source expressions. Dangerous keywords require an explanation. */
export const k = {
  self: "'self'",
  none: "'none'",
  nonce: NONCE_PLACEHOLDER,
  strictDynamic: "'strict-dynamic'",
  reportSample: "'report-sample'",
  wasmUnsafeEval: "'wasm-unsafe-eval'",
  /** Permit inline code; weakens XSS protection unless ignored by a nonce or hash. */
  unsafeInline: ({ reason }: { reason: string }) => ({
    source: "'unsafe-inline'",
    reason,
  }),
  /** Permit dynamic JavaScript evaluation; increases XSS risk. */
  unsafeEval: ({ reason }: { reason: string }) => ({
    source: "'unsafe-eval'",
    reason,
  }),
  /** Permit hashes for inline handlers; can weaken protection. */
  unsafeHashes: ({ reason }: { reason: string }) => ({
    source: "'unsafe-hashes'",
    reason,
  }),
  /** Authorise content matching a cryptographic hash. */
  hash: (algorithm: 'sha256' | 'sha384' | 'sha512', digest: string) =>
    `'${algorithm}-${digest}'`,
} as const;
/** Use Web Crypto to create a fresh, unpredictable per-response nonce. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}
