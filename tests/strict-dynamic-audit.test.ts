import { expect, it } from 'vitest';
import { audit, definePolicy, NONCE, STRICT_DYNAMIC } from '../src/index';

it('explains host fallback ignored by strict-dynamic', () => {
  const policy = definePolicy({
    base: {
      scripts: [NONCE, STRICT_DYNAMIC, 'https://cdn.example.com'],
    },
  });
  expect(
    audit(policy).find((f) => f.ruleId === 'ignored-by-strict-dynamic'),
  ).toMatchObject({ source: 'https://cdn.example.com', severity: 'info' });
});
