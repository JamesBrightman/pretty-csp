import { definePolicy, defineRuleSet } from '../src/core';
import { sourceExpressions, unsafeInline, unsafeEval } from '../src/keywords';

// This file is checked by tsc; calls are not executed by the test runner.
function verifyTypes() {
  defineRuleSet({
    name: 'safe',
    purpose: 'test',
    rules: { scripts: [unsafeInline({ reason: 'legacy' })] },
  });
  definePolicy({ base: { scripts: [unsafeEval({ reason: 'legacy' })] } });
  defineRuleSet({
    name: "'unsafe-inline'",
    purpose: "'unsafe-inline'",
    tags: ["'unsafe-inline'"],
    rules: { scripts: [sourceExpressions.self] },
  });
  defineRuleSet({
    name: 'unsafe',
    purpose: 'test',
    // @ts-expect-error risky literal source requires a reason
    rules: { scripts: ["'unsafe-inline'"] },
  });
  // @ts-expect-error risky literal source requires a reason
  definePolicy({ base: { scripts: ["'unsafe-eval'"] } });
  // @ts-expect-error risky literal source requires a reason
  definePolicy({ base: { directives: { 'script-src': ["'unsafe-hashes'"] } } });
}

void verifyTypes;
