import { expect, it } from 'vitest';
import { audit, definePolicy, sourceExpressions } from '../src/index';

it('explains host fallback ignored by strict-dynamic', () => {
  const policy = definePolicy({
    base: {
      scripts: [
        sourceExpressions.nonce,
        sourceExpressions.strictDynamic,
        'https://cdn.example.com',
      ],
    },
  });
  expect(
    audit(policy).find((f) => f.ruleId === 'ignored-by-strict-dynamic'),
  ).toMatchObject({ source: 'https://cdn.example.com', severity: 'info' });
});
