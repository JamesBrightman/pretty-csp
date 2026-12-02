import { expect, it } from 'vitest';
import { audit, definePolicy } from '../src/index';

it('flags wildcards over a single-label suffix', () => {
  const policy = definePolicy({ base: { scripts: ['https://*.com'] } });
  expect(audit(policy)).toContainEqual(
    expect.objectContaining({
      ruleId: 'broad-wildcard',
      source: 'https://*.com',
    }),
  );
});
