import { describe, expect, it } from 'vitest';
import { definePolicy } from '../src/core';
import { parseViolationReports, replayReports } from '../src/reports';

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
