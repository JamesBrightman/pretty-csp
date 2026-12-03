import { definePolicy, sourceExpressions } from '@jamesbrightman/pretty-csp';

export const policy = definePolicy({
  base: {
    default: [sourceExpressions.self],
    scripts: [sourceExpressions.nonce, sourceExpressions.strictDynamic],
    objects: [sourceExpressions.none],
    baseUri: [sourceExpressions.self],
    frameAncestors: [sourceExpressions.none],
  },
});
