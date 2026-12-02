/** Request metadata needed to evaluate checks which cannot be decided from a URL alone. */
export interface MatchOptions {
  /** Origin of the protected document, required for 'self' and schemeless sources. */
  origin?: string;
  /** Number of redirects before this URL; paths are not checked after a redirect. */
  redirectCount?: number;
  /** Nonce on the request; supply an empty string if the request has none. */
  nonce?: string;
  /** Rendered policy nonce for a dynamic nonce placeholder. */
  policyNonce?: string;
  /** Integrity metadata tokens on the request; supply an empty array if absent. */
  integrity?: readonly string[];
  /** Whether a script was parser-inserted. */
  parserInserted?: boolean;
}

/** A conservative CSP decision. `indeterminate` never implies browser permission. */
export interface AllowsResult {
  status: 'allowed' | 'blocked' | 'indeterminate';
  allowed: boolean | null;
  effectiveDirective?: string;
  matchedSource?: string;
  reason?: string;
}

type Match = 'yes' | 'no' | 'unknown';
const friendly: Record<string, string> = {
  scripts: 'script-src',
  connect: 'connect-src',
  images: 'img-src',
  styles: 'style-src',
  fonts: 'font-src',
  frames: 'frame-src',
  forms: 'form-action',
  media: 'media-src',
  workers: 'worker-src',
  manifest: 'manifest-src',
  default: 'default-src',
  objects: 'object-src',
  baseUri: 'base-uri',
  frameAncestors: 'frame-ancestors',
};
const fallbacks: Record<string, readonly string[]> = {
  'script-src-elem': ['script-src-elem', 'script-src', 'default-src'],
  'script-src-attr': ['script-src-attr', 'script-src', 'default-src'],
  'style-src-elem': ['style-src-elem', 'style-src', 'default-src'],
  'style-src-attr': ['style-src-attr', 'style-src', 'default-src'],
  'worker-src': ['worker-src', 'child-src', 'script-src', 'default-src'],
  'frame-src': ['frame-src', 'child-src', 'default-src'],
};
for (const name of [
  'script-src',
  'style-src',
  'child-src',
  'connect-src',
  'font-src',
  'img-src',
  'manifest-src',
  'media-src',
  'object-src',
]) {
  fallbacks[name] = [name, 'default-src'];
}
for (const name of [
  'default-src',
  'form-action',
  'base-uri',
  'frame-ancestors',
])
  fallbacks[name] = [name];

function decision(
  status: AllowsResult['status'],
  effectiveDirective?: string,
  reason?: string,
  matchedSource?: string,
): AllowsResult {
  return {
    status,
    allowed: status === 'indeterminate' ? null : status === 'allowed',
    ...(effectiveDirective && { effectiveDirective }),
    ...(reason && { reason }),
    ...(matchedSource && { matchedSource }),
  };
}

// CSP3 §6.7.2.9: upgrades are asymmetric; ws and wss have special cases.
function schemeMatches(source: string, target: string): boolean {
  source = source.toLowerCase();
  target = target.toLowerCase();
  return (
    source === target ||
    (source === 'http' && target === 'https') ||
    (source === 'ws' && ['wss', 'http', 'https'].includes(target)) ||
    (source === 'wss' && target === 'https')
  );
}
function scheme(url: URL): string {
  return url.protocol.slice(0, -1).toLowerCase();
}
function defaultPort(s: string): string | undefined {
  return (
    { http: '80', https: '443', ws: '80', wss: '443', ftp: '21' } as Record<
      string,
      string
    >
  )[s];
}
function selfMatches(url: URL, origin: URL): boolean {
  if (scheme(url) === 'blob') return false;
  if (origin.origin !== 'null' && origin.origin === url.origin) return true;
  const os = scheme(origin),
    us = scheme(url);
  const portsMatch = origin.port === url.port || (!origin.port && !url.port);
  return (
    origin.hostname !== '' &&
    origin.hostname === url.hostname &&
    portsMatch &&
    (us === 'https' ||
      us === 'wss' ||
      (os === 'http' && (us === 'http' || us === 'ws')))
  );
}
// Percent-decode each segment to bytes, not URI components: %2F remains inside its segment.
function segmentBytes(segment: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < segment.length;) {
    const encoded = segment.slice(i).match(/^%([0-9a-f]{2})/i);
    if (encoded) {
      bytes.push(parseInt(encoded[1]!, 16));
      i += 3;
      continue;
    }
    const point = segment.codePointAt(i)!;
    const character = String.fromCodePoint(point);
    bytes.push(...new TextEncoder().encode(character));
    i += character.length;
  }
  return bytes.join(',');
}
// CSP3 §6.7.2.12: a trailing slash makes the source a segment prefix.
function pathMatches(pattern: string, target: string): boolean {
  if (!pattern || (pattern === '/' && !target)) return true;
  const a = pattern.split('/'),
    b = target.split('/');
  if (a.length > b.length || (!pattern.endsWith('/') && a.length !== b.length))
    return false;
  if (pattern.endsWith('/')) a.pop();
  return a.every((part, i) => segmentBytes(part) === segmentBytes(b[i]!));
}

// CSP3 §§6.7.2.8–12. Unknown context stays unknown instead of silently assuming it.
function sourceMatches(
  source: string,
  url: URL,
  origin: URL | undefined,
  redirectCount: number | undefined,
): Match {
  const lower = source.toLowerCase(),
    targetScheme = scheme(url);
  if (lower === "'self'")
    return origin ? (selfMatches(url, origin) ? 'yes' : 'no') : 'unknown';
  if (source === '*')
    return ['http', 'https'].includes(targetScheme)
      ? 'yes'
      : origin
        ? scheme(origin) === targetScheme
          ? 'yes'
          : 'no'
        : 'unknown';
  const schemeOnly = source.match(/^([a-z][a-z0-9+.-]*):$/i);
  if (schemeOnly)
    return schemeMatches(schemeOnly[1]!, targetScheme) ? 'yes' : 'no';
  // Host expressions do not admit credentials, query strings, or fragments.
  const host = source.match(
    /^(?:([a-z][a-z0-9+.-]*):\/\/)?(\*|(?:\*\.)?[a-z0-9.-]+)(?::(\*|[0-9]+))?(\/[^?#]*)?$/i,
  );
  if (!host) return 'no';
  const [, explicitScheme, patternHost, port, path] = host;
  if (
    !url.hostname ||
    /^\[/.test(url.hostname) ||
    /^\d+(?:\.\d+){3}$/.test(url.hostname)
  )
    return 'no';
  if (!explicitScheme && !origin) return 'unknown';
  if (!schemeMatches(explicitScheme ?? scheme(origin!), targetScheme))
    return 'no';
  const domain = url.hostname.toLowerCase(),
    pattern = patternHost!.toLowerCase();
  if (
    pattern !== '*' &&
    !(pattern.startsWith('*.')
      ? domain.endsWith(pattern.slice(1))
      : domain === pattern)
  )
    return 'no';
  if (port !== '*') {
    const targetPort = url.port || undefined;
    if (
      port === undefined
        ? targetPort !== undefined
        : Number(port) !== Number(targetPort ?? defaultPort(targetScheme))
    )
      return 'no';
  }
  if (path && !pathMatches(path, url.pathname)) {
    if (redirectCount === undefined) return 'unknown';
    if (redirectCount === 0) return 'no';
  }
  return 'yes';
}

/**
 * Evaluate a URL against a CSP directive. This deliberately returns indeterminate when
 * relevant request context is unavailable. It is not a full browser simulation.
 * Algorithms: https://www.w3.org/TR/CSP3/#match-url-to-source-list and #directive-fallback-list
 */
export function matchPolicy(
  directives: Readonly<Record<string, readonly string[]>>,
  directive: string,
  input: string,
  options: MatchOptions = {},
): AllowsResult {
  const requested = friendly[directive] ?? directive.toLowerCase();
  // URL checks for scripts and styles represent element fetches, whose explicit
  // -elem directives take precedence over script-src/style-src (CSP3 �6.8.3).
  const name =
    requested === 'script-src'
      ? 'script-src-elem'
      : requested === 'style-src'
        ? 'style-src-elem'
        : requested;
  const chain = fallbacks[name];
  if (!chain)
    return decision(
      'indeterminate',
      undefined,
      'Unsupported directive or inline check',
    );
  const effective = chain.find((key) =>
    Object.prototype.hasOwnProperty.call(directives, key),
  );
  if (!effective)
    return decision('allowed', undefined, 'No applicable directive');
  if (name.endsWith('-attr'))
    return decision(
      'indeterminate',
      effective,
      'Inline checks require element content and context',
    );
  if (name === 'frame-ancestors')
    return decision(
      'indeterminate',
      effective,
      'Frame enforcement depends on the complete ancestor chain',
    );
  if (
    options.redirectCount !== undefined &&
    (!Number.isInteger(options.redirectCount) || options.redirectCount < 0)
  )
    throw new TypeError('redirectCount must be a non-negative integer');
  let url: URL, origin: URL | undefined;
  try {
    url = new URL(input);
    if (options.origin !== undefined) {
      origin = new URL(options.origin);
      if (origin.origin === 'null') throw new Error('opaque');
    }
  } catch {
    throw new TypeError('Expected an absolute URL and a non-opaque origin');
  }
  const sources = directives[effective]!;
  const script = name === 'script-src' || name === 'script-src-elem';
  const style = name === 'style-src' || name === 'style-src-elem';
  const hasNoncePlaceholder = sources.includes("'nonce-{nonce}'");
  const nonceSources = sources.filter((s) =>
    /^'nonce-[a-z0-9+/_=-]+'$/i.test(s),
  );
  const hashes = sources.filter((s) =>
    /^'sha(256|384|512)-[a-z0-9+/_=-]+'$/i.test(s),
  );
  if (
    (script || style) &&
    options.nonce &&
    (nonceSources.some((s) => s.slice(7, -1) === options.nonce) ||
      (hasNoncePlaceholder &&
        options.policyNonce !== undefined &&
        options.nonce === options.policyNonce))
  )
    return decision('allowed', effective, 'Matching request nonce');
  if (
    script &&
    options.integrity?.length &&
    options.integrity.every((token) =>
      hashes.some((hash) => {
        const [hashAlg, hashDigest] = hash.slice(1, -1).split('-', 2);
        const [tokenAlg, tokenDigest] = token.split('-', 2);
        return (
          hashAlg?.toLowerCase() === tokenAlg?.toLowerCase() &&
          hashDigest !== undefined &&
          hashDigest === tokenDigest
        );
      }),
    )
  )
    return decision('allowed', effective, 'Matching integrity metadata');
  const missingNonce =
    (script || style) &&
    ((nonceSources.length > 0 && options.nonce === undefined) ||
      (hasNoncePlaceholder &&
        (options.nonce === undefined ||
          (options.nonce !== '' && options.policyNonce === undefined))));
  const missingIntegrity =
    script && hashes.length > 0 && options.integrity === undefined;
  if (script && sources.some((s) => s.toLowerCase() === "'strict-dynamic'")) {
    if (options.parserInserted === false)
      return decision(
        'allowed',
        effective,
        'Non-parser-inserted script under strict-dynamic',
      );
    if (
      options.parserInserted === undefined ||
      missingNonce ||
      missingIntegrity
    )
      return decision(
        'indeterminate',
        effective,
        'Script nonce, integrity or parser metadata is missing',
      );
    return decision(
      'blocked',
      effective,
      'Parser-inserted script has no matching nonce or integrity metadata',
    );
  }
  let unknown = false;
  for (const source of sources) {
    const match = sourceMatches(source, url, origin, options.redirectCount);
    if (match === 'yes')
      return decision('allowed', effective, undefined, source);
    if (match === 'unknown') unknown = true;
  }
  if (unknown || missingNonce || missingIntegrity)
    return decision(
      'indeterminate',
      effective,
      'Origin, redirect count, nonce or integrity metadata is missing',
    );
  return decision('blocked', effective, 'No source matched');
}
