import { matchPolicy } from '../matching';
import type { AllowsResult } from '../matching';

/** Relevant fields from a CSP violation. Reports do not always include enough context to replay. */
export interface ViolationReport {
  directive: string;
  blockedURL: string;
  documentURL?: string;
}
export interface ReplayResult {
  report: ViolationReport;
  result: AllowsResult;
}
function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}
function field(
  obj: Record<string, unknown>,
  ...keys: string[]
): string | undefined {
  for (const key of keys)
    if (typeof obj[key] === 'string' && obj[key]) return obj[key] as string;
  return undefined;
}
/** Parse CSP legacy reports or Reporting API envelopes. Unsupported formats fail explicitly. */
export function parseViolationReports(input: unknown): ViolationReport[] {
  if (typeof input === 'string') {
    try {
      input = JSON.parse(input) as unknown;
    } catch {
      throw new Error('Invalid report JSON');
    }
  }
  const items = Array.isArray(input) ? input : [input];
  return items.map((item, index) => {
    const envelope = record(item);
    if (!envelope) throw new Error(`Unsupported report at index ${index}`);
    const body =
      (envelope.type === 'csp' ? record(envelope.csp) : undefined) ??
      record(envelope['csp-report']) ??
      (envelope.type === 'csp-violation' ? record(envelope.body) : undefined) ??
      envelope;
    const directive = field(
      body,
      'effective-directive',
      'effectiveDirective',
      'effective_directive',
      'violated-directive',
      'violatedDirective',
      'violated_directive',
    );
    const blockedURL = field(
      body,
      'blocked-uri',
      'blockedURL',
      'blockedUri',
      'blocked_uri',
    );
    const documentURL = field(
      body,
      'document-uri',
      'documentURL',
      'documentUri',
      'document_uri',
    );
    if (!directive || !blockedURL)
      throw new Error(`Unsupported or incomplete report at index ${index}`);
    return {
      directive: directive.split(' ')[0]!,
      blockedURL,
      ...(documentURL ? { documentURL } : {}),
    };
  });
}
/** Replay without inventing nonce, redirect, integrity or parser metadata. */
export function replayReports(
  directives: Readonly<Record<string, readonly string[]>>,
  reports: readonly ViolationReport[],
): ReplayResult[] {
  return reports.map((report) => {
    let origin: string | undefined;
    try {
      if (report.documentURL) {
        const parsedOrigin = new URL(report.documentURL).origin;
        if (parsedOrigin !== 'null') origin = parsedOrigin;
      }
    } catch {
      /* Preserve indeterminate result below. */
    }
    let blocked: URL;
    try {
      blocked = new URL(report.blockedURL);
    } catch {
      return {
        report,
        result: {
          status: 'indeterminate',
          allowed: null,
          reason: 'Report does not contain a replayable URL',
        },
      };
    }
    if (!['http:', 'https:', 'ws:', 'wss:'].includes(blocked.protocol)) {
      return {
        report,
        result: {
          status: 'indeterminate',
          allowed: null,
          reason: 'Report does not contain a replayable network URL',
        },
      };
    }
    const result = matchPolicy(
      directives,
      report.directive,
      report.blockedURL,
      origin ? { origin } : {},
    );
    // Violation reports may reduce cross-origin URLs to an origin, losing paths.
    // A positive match on a source with a path is therefore not proof of an allowed request.
    if (
      result.status === 'allowed' &&
      result.matchedSource &&
      result.matchedSource.replace(/^[a-z]+:\/\//i, '').includes('/')
    ) {
      return {
        report,
        result: {
          status: 'indeterminate',
          allowed: null,
          reason: 'Report may omit the request path',
        },
      };
    }
    return { report, result };
  });
}
