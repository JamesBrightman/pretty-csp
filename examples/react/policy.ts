import { definePolicy, SELF, NONE } from '@jamesbrightman/pretty-csp';

export const policy = definePolicy({
  base: {
    default: [SELF],
    scripts: [SELF],
    styles: [SELF],
    objects: [NONE],
    baseUri: [SELF],
    frameAncestors: [NONE],
  },
});
