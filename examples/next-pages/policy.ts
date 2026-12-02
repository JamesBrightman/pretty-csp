import { definePolicy, k } from 'pretty-csp';

export const policy = definePolicy({
  base: {
    default: [k.self],
    scripts: [k.nonce, k.strictDynamic],
    objects: [k.none],
    baseUri: [k.self],
    frameAncestors: [k.none],
  },
});
