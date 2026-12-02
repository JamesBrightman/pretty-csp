import { describe, expect, it } from 'vitest';
import { matchPolicy } from './index';

const url = 'https://cdn.example.com/assets/file.js';
const evaluate = (
  sources: string[],
  input = url,
  options: Parameters<typeof matchPolicy>[3] = {},
) =>
  matchPolicy({ 'img-src': sources }, 'images', input, {
    redirectCount: 0,
    ...options,
  });

describe('CSP3 source matching (§6.7.2.7–12)', () => {
  it.each([
    ['https://cdn.example.com', url, 'allowed'],
    ['http://cdn.example.com', url, 'allowed'],
    ['https:', url, 'allowed'],
    ['http:', url, 'allowed'],
    ['https://*.example.com', url, 'allowed'],
    ['https://*.example.com', 'https://example.com/', 'blocked'],
    ['https://cdn.example.com:443', url, 'allowed'],
    ['https://cdn.example.com:444', url, 'blocked'],
    ['https://cdn.example.com:*', 'https://cdn.example.com:444/', 'allowed'],
    ['https://cdn.example.com', 'https://cdn.example.com:444/', 'blocked'],
    ['https://cdn.example.com/assets', url, 'blocked'],
    ['https://cdn.example.com/assets/', url, 'allowed'],
    [
      'https://cdn.example.com/assets/',
      'https://cdn.example.com/assets2/x',
      'blocked',
    ],
    [
      'https://cdn.example.com/a%2Fb',
      'https://cdn.example.com/a%2fb',
      'allowed',
    ],
    ['https://cdn.example.com/a%2Fb', 'https://cdn.example.com/a/b', 'blocked'],
    ['data:', 'data:image/png;base64,AA==', 'allowed'],
    ['*', 'data:image/png;base64,AA==', 'indeterminate'],
    ["'none'", url, 'blocked'],
  ])('%s against %s is %s', (source, input, expected) => {
    expect(evaluate([source], input).status).toBe(expected);
  });
  it('ignores none in a list with another matching expression', () => {
    expect(evaluate(["'none'", 'https://cdn.example.com']).status).toBe(
      'allowed',
    );
  });
  it('treats an empty source list as blocking', () => {
    expect(evaluate([]).status).toBe('blocked');
  });
  it('matches WebSocket upgrades and constrains wildcard schemes', () => {
    expect(evaluate(['ws:'], 'wss://cdn.example.com/x').status).toBe('allowed');
    expect(evaluate(['wss:'], 'ws://cdn.example.com/x').status).toBe('blocked');
    expect(
      evaluate(['*'], 'data:image/png;base64,AA==', {
        origin: 'https://site.example',
      }).status,
    ).toBe('blocked');
    expect(
      evaluate(["'self'"], 'https://cdn.example.com:8443/x', {
        origin: 'http://cdn.example.com:8443',
      }).status,
    ).toBe('allowed');
    expect(
      evaluate(["'self'"], 'https://cdn.example.com:8444/x', {
        origin: 'http://cdn.example.com:8443',
      }).status,
    ).toBe('blocked');
  });
  it('handles CSP keyword and scheme case without guessing wildcard origins', () => {
    expect(
      evaluate(["'SELF'"], 'https://site.example/a', {
        origin: 'https://site.example',
      }).status,
    ).toBe('allowed');
    expect(evaluate(['HTTPS:'], 'https://cdn.example/a').status).toBe(
      'allowed',
    );
    expect(evaluate(['*'], 'data:image/png;base64,AA==').status).toBe(
      'indeterminate',
    );
    expect(
      evaluate(['*'], 'data:image/png;base64,AA==', {
        origin: 'https://site.example',
      }).status,
    ).toBe('blocked');
  });
  it('requires origin for self and schemeless sources', () => {
    expect(evaluate(["'self'"]).status).toBe('indeterminate');
    expect(evaluate(['cdn.example.com']).status).toBe('indeterminate');
    expect(
      evaluate(["'self'"], url, { origin: 'http://cdn.example.com' }).status,
    ).toBe('allowed');
    expect(
      evaluate(["'self'"], 'blob:https://cdn.example.com/id', {
        origin: 'https://cdn.example.com',
      }).status,
    ).toBe('blocked');
    expect(
      evaluate(['cdn.example.com'], url, { origin: 'https://site.example.com' })
        .status,
    ).toBe('allowed');
  });
  it('ignores path after redirect and admits uncertainty without a redirect count', () => {
    const policy = { 'img-src': ['https://cdn.example.com/other/'] };
    expect(matchPolicy(policy, 'img-src', url).status).toBe('indeterminate');
    expect(
      matchPolicy(policy, 'img-src', url, { redirectCount: 0 }).status,
    ).toBe('blocked');
    expect(
      matchPolicy(policy, 'img-src', url, { redirectCount: 1 }).status,
    ).toBe('allowed');
  });
});

describe('directive fallback and script checks', () => {
  it('uses each directive’s fallback order', () => {
    const directives = {
      'default-src': ["'none'"],
      'script-src': ['https://cdn.example.com'],
      'child-src': ["'none'"],
    };
    expect(matchPolicy(directives, 'worker-src', url).effectiveDirective).toBe(
      'child-src',
    );
    expect(matchPolicy(directives, 'script-src-elem', url).status).toBe(
      'allowed',
    );
    expect(matchPolicy(directives, 'frame-src', url).status).toBe('blocked');
    expect(matchPolicy(directives, 'form-action', url).status).toBe('allowed');
    expect(matchPolicy(directives, 'base-uri', url).status).toBe('allowed');
  });
  it('honors element-specific directives over script and style fallback', () => {
    const policy = {
      'script-src': ['https://cdn.example.com'],
      'script-src-elem': ["'none'"],
      'style-src': ['https://cdn.example.com'],
      'style-src-elem': ["'none'"],
    };
    expect(matchPolicy(policy, 'scripts', url).status).toBe('blocked');
    expect(matchPolicy(policy, 'script-src', url).effectiveDirective).toBe(
      'script-src-elem',
    );
    expect(matchPolicy(policy, 'styles', url).status).toBe('blocked');
  });
  it('does not model a single frame ancestor as the whole chain', () => {
    expect(
      matchPolicy({ 'frame-ancestors': ["'self'"] }, 'frame-ancestors', url)
        .status,
    ).toBe('indeterminate');
  });
  it('returns indeterminate for missing script context, and honors strict-dynamic', () => {
    const policy = {
      'script-src': [
        "'nonce-YWJj'",
        "'strict-dynamic'",
        'https://cdn.example.com',
      ],
    };
    expect(matchPolicy(policy, 'scripts', url).status).toBe('indeterminate');
    expect(
      matchPolicy(policy, 'scripts', url, {
        parserInserted: true,
        nonce: '',
        integrity: [],
      }).status,
    ).toBe('blocked');
    expect(
      matchPolicy(policy, 'scripts', url, {
        parserInserted: false,
        nonce: '',
        integrity: [],
      }).status,
    ).toBe('allowed');
    expect(matchPolicy(policy, 'scripts', url, { nonce: 'YWJj' }).status).toBe(
      'allowed',
    );
  });
  it('compares complete integrity metadata before allowing a script', () => {
    const policy = { 'script-src': ["'sha256-YWJj'"] };
    expect(matchPolicy(policy, 'scripts', url).status).toBe('indeterminate');
    expect(
      matchPolicy(policy, 'scripts', url, { integrity: ['sha256-YWJj'] })
        .status,
    ).toBe('allowed');
    expect(
      matchPolicy(policy, 'scripts', url, {
        integrity: ['sha256-YWJj', 'sha384-ZGVm'],
      }).status,
    ).toBe('blocked');
  });
  it('requires missing nonce information before blocking scripts', () => {
    const policy = { 'script-src': ["'nonce-YWJj'"] };
    expect(matchPolicy(policy, 'scripts', url).status).toBe('indeterminate');
    expect(matchPolicy(policy, 'scripts', url, { nonce: '' }).status).toBe(
      'blocked',
    );
  });
  it('requires the rendered value to evaluate a dynamic nonce', () => {
    const policy = { 'script-src': ["'nonce-{nonce}'"] };
    expect(matchPolicy(policy, 'scripts', url).status).toBe('indeterminate');
    expect(matchPolicy(policy, 'scripts', url, { nonce: 'abc' }).status).toBe(
      'indeterminate',
    );
    expect(
      matchPolicy(policy, 'scripts', url, { nonce: '', policyNonce: 'abc' })
        .status,
    ).toBe('blocked');
    expect(
      matchPolicy(policy, 'scripts', url, { nonce: 'abc', policyNonce: 'abc' })
        .status,
    ).toBe('allowed');
  });
  it('rejects malformed URLs and redirect counts', () => {
    expect(() => matchPolicy({ 'img-src': [] }, 'img-src', 'bad')).toThrow();
    expect(() => evaluate([], url, { redirectCount: -1 })).toThrow();
  });
});
