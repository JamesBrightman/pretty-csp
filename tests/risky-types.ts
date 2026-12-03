import { definePolicy, defineRuleSet } from '../src/core';
import { SELF, unsafeInline, unsafeEval } from '../src/keywords';

// This file is checked by tsc; calls are not executed by the test runner.
function verifyTypes() {
  const policy = definePolicy({});
  const first = defineRuleSet({
    name: 'First',
    purpose: 'test',
    rules: { images: [SELF] },
  });
  const second = defineRuleSet({
    name: 'Second',
    purpose: 'test',
    rules: { connect: [SELF] },
  });
  const shared = [first, second] as const;
  policy.withRuleSet(first);
  policy.withRuleSet(shared);
  policy.withRuleSet([
    ...shared,
    {
      name: 'Third',
      purpose: 'test',
      rules: { scripts: [unsafeInline({ reason: 'legacy' })] },
    },
  ]);
  // @ts-expect-error risky literal source requires a reason in array input too
  policy.withRuleSet([
    {
      name: 'Unsafe',
      purpose: 'test',
      rules: { scripts: ["'unsafe-inline'"] },
    },
  ]);
  // @ts-expect-error each item must be a rule set
  policy.withRuleSet([first, 'invalid']);
  // @ts-expect-error array spreading must not bypass required risk reasons
  policy.withRuleSet([
    ...shared,
    {
      name: 'Unsafe spread',
      purpose: 'test',
      rules: { scripts: ["'unsafe-eval'"] },
    },
  ]);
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
    rules: { scripts: [SELF] },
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
