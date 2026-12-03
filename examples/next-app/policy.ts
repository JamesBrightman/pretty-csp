import {
  definePolicy,
  SELF,
  NONE,
  NONCE,
  STRICT_DYNAMIC,
} from '@jamesbrightman/pretty-csp';

export const policy = definePolicy({
  base: {
    default: [SELF],
    scripts: [NONCE, STRICT_DYNAMIC],
    objects: [NONE],
    baseUri: [SELF],
    frameAncestors: [NONE],
  },
});
