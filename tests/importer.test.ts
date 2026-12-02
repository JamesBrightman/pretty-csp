import { describe, expect, it } from 'vitest';
import { importHeader, serializeImportedPolicy } from '../src/importer';
import { parseViolationReports, replayReports } from '../src/reports';

describe('importing headers', () => {
  it('retains unknown and empty directives and duplicate semantics', () => {
    const policy = importHeader(
      "default-src 'self'; future-directive example; sandbox; DEFAULT-src https://example.com; img-src https://cdn.example/assets/ data:",
    );
    expect(policy.directives).toEqual([
      { name: 'default-src', values: ["'self'"], ignored: false },
      { name: 'future-directive', values: ['example'], ignored: false },
      { name: 'sandbox', values: [], ignored: false },
      { name: 'default-src', values: ['https://example.com'], ignored: true },
      {
        name: 'img-src',
        values: ['https://cdn.example/assets/', 'data:'],
        ignored: false,
      },
    ]);
    expect(policy.warnings).toHaveLength(1);
    expect(importHeader(serializeImportedPolicy(policy)).directives).toEqual(
      policy.directives,
    );
  });
  it('refuses injection, multiple policies, invalid names and unsafe object serialization', () => {
    expect(() => importHeader("default-src 'self'\r\nX: bad")).toThrow();
    expect(() => importHeader("default-src 'self', img-src *")).toThrow();
    expect(() => importHeader('bad_name x')).toThrow();
    expect(() =>
      serializeImportedPolicy({
        directives: [
          { name: 'img-src', values: ['x; script-src *'], ignored: false },
        ],
        warnings: [],
      }),
    ).toThrow();
  });
});

describe('header whitespace', () => {
  it('accepts tabs between CSP tokens but rejects line breaks', () => {
    expect(
      importHeader("img-src\t'self'\thttps://cdn.example").directives[0]
        ?.values,
    ).toEqual(["'self'", 'https://cdn.example']);
    expect(() => importHeader('img-src\nhttps://cdn.example')).toThrow();
  });
});

describe('report replay', () => {
  const legacy = {
    'csp-report': {
      'effective-directive': 'connect-src',
      'blocked-uri': 'https://api.example/v1',
      'document-uri': 'https://site.example/',
    },
  };
  it('parses legacy and Reporting API inputs', () => {
    expect(parseViolationReports(JSON.stringify(legacy))).toEqual([
      {
        directive: 'connect-src',
        blockedURL: 'https://api.example/v1',
        documentURL: 'https://site.example/',
      },
    ]);
    expect(
      parseViolationReports([
        {
          type: 'csp-violation',
          body: {
            effectiveDirective: 'img-src',
            blockedURL: 'https://images.example/',
          },
        },
      ]),
    ).toEqual([
      { directive: 'img-src', blockedURL: 'https://images.example/' },
    ]);
  });
  it('rejects unsupported and incomplete formats', () => {
    expect(() => parseViolationReports('not json')).toThrow(/JSON/);
    expect(() => parseViolationReports([{ body: {} }])).toThrow(/incomplete/);
  });
  it('replays network requests and declines to guess about inline requests', () => {
    const reports = parseViolationReports(legacy);
    expect(
      replayReports({ 'connect-src': ['https://api.example'] }, reports)[0]
        ?.result.status,
    ).toBe('allowed');
    expect(
      replayReports({ 'script-src': ["'self'"] }, [
        { directive: 'script-src', blockedURL: 'inline' },
      ])[0]?.result.status,
    ).toBe('indeterminate');
  });
});
import { importedPolicyToDraft } from '../src/importer';
import { definePolicy } from '../src/core';

describe('reviewable migration draft', () => {
  it('converts supported imports while preserving sources and explaining unsafe keywords', () => {
    const draft = importedPolicyToDraft(
      importHeader(
        "default-src 'self'; script-src https://cdn.example 'unsafe-inline'; object-src 'none'; upgrade-insecure-requests",
      ),
    );
    const policy = definePolicy(draft);
    expect(policy.toObject()).toEqual({
      'default-src': ["'self'"],
      'object-src': ["'none'"],
      'script-src': ["'unsafe-inline'", 'https://cdn.example'],
      'upgrade-insecure-requests': [],
    });
    expect(
      policy.explain().find((row) => row.source === "'unsafe-inline'")?.reason,
    ).toMatch(/review/i);
  });
  it('fails instead of dropping empty, duplicate, or unsupported directives', () => {
    for (const header of [
      'sandbox',
      'script-src a; script-src b',
      'report-uri https://example.com',
      "trusted-types 'allow-duplicates'",
      "script-src 'nonce-{nonce}'",
      'future-directive alpha beta',
    ]) {
      expect(() => importedPolicyToDraft(importHeader(header))).toThrow();
    }
  });
  it('handles Sentry CSP event format and opaque origins safely', () => {
    const sentry = {
      type: 'csp',
      csp: {
        effective_directive: 'connect-src',
        blocked_uri: 'https://api.example/',
        document_uri: 'data:text/html,hello',
      },
    };
    const reports = parseViolationReports([sentry]);
    expect(reports[0]?.documentURL).toBe('data:text/html,hello');
    expect(
      definePolicy({ base: { connect: ["'self'"] } }).check([sentry])[0]?.result
        .status,
    ).toBe('indeterminate');
  });
});
