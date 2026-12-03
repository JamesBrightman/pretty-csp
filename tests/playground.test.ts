import { describe, expect, it } from 'vitest';
import * as api from '../src/index';
import { evaluatePolicy } from '../website/src/components/PolicyPlayground/evaluatePolicy';

describe('live policy examples', () => {
  it('supports TypeScript annotations, type imports, assertions, and satisfies', () => {
    const policy = evaluatePolicy(
      `
      import { definePolicy, SELF, type PolicyConfig } from '@jamesbrightman/pretty-csp';
      import type { Policy } from '@jamesbrightman/pretty-csp';
      type ImageSources = string[];
      interface ImageRules { images: ImageSources; }
      const origin = SELF as string;
      const rules: ImageRules = { images: [origin] };
      export const policy: Policy = definePolicy({ base: rules } satisfies PolicyConfig);
    `,
      api,
    );
    expect(policy.toHeader()).toBe("img-src 'self'");
  });
  it('renders edited declarations with imports and source helpers', () => {
    const policy = evaluatePolicy(
      `
      import { definePolicy as create, SELF as SAME_ORIGIN } from '@jamesbrightman/pretty-csp';
      export const policy = create({ base: { images: [SAME_ORIGIN, 'https://images.example.com'] } });
    `,
      api,
    );
    expect(policy.toHeader()).toBe("img-src 'self' https://images.example.com");
  });

  it('composes reusable rule sets and preserves contribution names', () => {
    const policy = evaluatePolicy(
      `
      import { definePolicy, defineRuleSet, SELF } from '@jamesbrightman/pretty-csp';
      const sources = ['https://api.example.com'];
      const rules = { connect: [...sources] };
      const api = defineRuleSet({ name: 'API', purpose: 'Product data', rules: { ...rules } });
      export default definePolicy({ base: { default: [SELF] } })
        .withRuleSet([api]).without('Missing');
    `,
      api,
    );
    expect(policy.toHeader()).toBe(
      "connect-src https://api.example.com; default-src 'self'",
    );
    expect(policy.explain()).toContainEqual({
      directive: 'connect-src',
      source: 'https://api.example.com',
      ruleSet: 'API',
    });
  });

  it('keeps runtime schema validation and risk reasons', () => {
    expect(() =>
      evaluatePolicy(
        `import { definePolicy } from '@jamesbrightman/pretty-csp'; export const policy = definePolicy({ base: { images: ['bad; injected'] } });`,
        api,
      ),
    ).toThrow();
    expect(
      evaluatePolicy(
        `import { definePolicy, unsafeEval } from '@jamesbrightman/pretty-csp'; export const policy = definePolicy({ base: { scripts: [unsafeEval({ reason: 'Legacy integration' })] } });`,
        api,
      ).toHeader(),
    ).toBe("script-src 'unsafe-eval'");
  });

  it.each([
    'export const policy = definePolicy({',
    'export const policy = {};',
    'while (true) {}',
    'globalThis.fetch("https://example.com");',
    'const factory = () => definePolicy({}); export const policy = factory();',
    'export const policy = definePolicy.constructor("return globalThis")();',
    'import { definePolicy } from "https://example.com/package.js";',
    'export const policy = definePolicy({ base: { __proto__: {} } });',
  ])('rejects invalid or executable input without running it: %s', (source) => {
    expect(() => evaluatePolicy(source, api)).toThrow();
  });
});
