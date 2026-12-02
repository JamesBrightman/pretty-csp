/* eslint-disable no-control-regex -- CSP input must reject ASCII control characters. */
import { z } from 'zod';

/** Friendly resource names mapped to CSP directives. */
export const resourceDirectives = {
  scripts: 'script-src',
  connect: 'connect-src',
  images: 'img-src',
  styles: 'style-src',
  fonts: 'font-src',
  frames: 'frame-src',
  forms: 'form-action',
  media: 'media-src',
  workers: 'worker-src',
  manifest: 'manifest-src',
} as const;
export const baseDirectives = {
  default: 'default-src',
  objects: 'object-src',
  baseUri: 'base-uri',
  frameAncestors: 'frame-ancestors',
} as const;
const risky = new Set(["'unsafe-inline'", "'unsafe-eval'", "'unsafe-hashes'"]);
const keywords = new Set([
  "'self'",
  "'none'",
  "'strict-dynamic'",
  "'report-sample'",
  "'wasm-unsafe-eval'",
  ...risky,
]);
/** Nonce placeholder, replaced only when rendering a header. */
export const NONCE_PLACEHOLDER = "'nonce-{nonce}'";

function isSource(value: string): boolean {
  if (
    !value ||
    /[\x00-\x20\x7f;,]/.test(value) ||
    /^[a-z][a-z0-9+.-]*\/\//i.test(value)
  )
    return false;
  if (
    keywords.has(value.toLowerCase()) ||
    value === NONCE_PLACEHOLDER ||
    value === '*' ||
    /^[a-z][a-z0-9+.-]*:\/\/\*(?::(?:\d+|\*))?(?:\/[^\s;,#?]*)?$/i.test(value)
  )
    return true;
  if (
    /^'(nonce-[A-Za-z0-9+/_-]+={0,2}|sha(256|384|512)-[A-Za-z0-9+/_-]+={0,2})'$/i.test(
      value,
    )
  )
    return true;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:$/.test(value)) return true;
  // CSP host-source, including scheme-less hosts, optional wildcard, port and path.
  return /^(?:[a-z][a-z0-9+.-]*:\/\/)?(?:\*\.)?(?:[a-zA-Z0-9-]+\.)*[a-zA-Z0-9-]+(?::(?:\d+|\*))?(?:\/[^\s;,#?]*)?$/i.test(
    value,
  );
}
const sourceStringSchema = z
  .string()
  .refine(isSource, 'Invalid CSP source expression');
/** A source string, or a source annotated with a human-readable reason. Risky keywords require a reason. */
export const sourceEntrySchema = z.union([
  sourceStringSchema.refine(
    (s) => !risky.has(s.toLowerCase()),
    'Risky keyword requires a reason',
  ),
  z
    .object({ source: sourceStringSchema, reason: z.string().trim().min(1) })
    .strict(),
]);
const sourceList = z.array(sourceEntrySchema).min(1);
const sourceListDirectives = new Set([
  ...Object.values(resourceDirectives),
  ...Object.values(baseDirectives),
  'script-src-elem',
  'script-src-attr',
  'style-src-elem',
  'style-src-attr',
  'child-src',
]);
const rawDirectives = z.record(
  z
    .string()
    .regex(/^[a-z][a-z0-9-]*$/)
    .refine(
      (name) => sourceListDirectives.has(name),
      'Unsupported raw directive; only known source-list directives are supported',
    ),
  sourceList,
);
const reserved = new Set([
  'report-uri',
  'report-to',
  'upgrade-insecure-requests',
]);
const baseOnly = new Set([...Object.values(baseDirectives), ...reserved]);
const ruleShape = Object.fromEntries(
  Object.keys(resourceDirectives).map((key) => [key, sourceList.optional()]),
) as {
  [K in keyof typeof resourceDirectives]: z.ZodOptional<typeof sourceList>;
};
/** Rule-set permissions. At least one directive must be supplied. */
export const rulesSchema = z
  .object({ ...ruleShape, directives: rawDirectives.optional() })
  .strict()
  .refine(
    (rules) =>
      Object.entries(rules).some(([key, value]) =>
        key === 'directives'
          ? Object.keys(value ?? {}).length > 0
          : value !== undefined,
      ),
    'At least one resource directive is required',
  )
  .superRefine((rules, ctx) => {
    for (const directive of Object.keys(rules.directives ?? {})) {
      if (baseOnly.has(directive))
        ctx.addIssue({
          code: 'custom',
          path: ['directives', directive],
          message: 'Base-only or reserved directive',
        });
    }
  });
/** Site-wide directives. */
export const baseSchema = z
  .object({
    ...ruleShape,
    default: sourceList.optional(),
    objects: sourceList.optional(),
    baseUri: sourceList.optional(),
    frameAncestors: sourceList.optional(),
    upgradeInsecureRequests: z.boolean().optional(),
    directives: rawDirectives.optional(),
  })
  .strict()
  .superRefine((base, ctx) => {
    for (const directive of Object.keys(base.directives ?? {})) {
      if (reserved.has(directive))
        ctx.addIssue({
          code: 'custom',
          path: ['directives', directive],
          message: 'Use the dedicated configuration field for this directive',
        });
    }
  });
/** A named, documented and optionally disabled group of permissions. */
export const ruleSetSchema = z
  .object({
    name: z.string().trim().min(1),
    purpose: z.string().trim().min(1),
    owner: z.string().trim().min(1).optional(),
    docs: z.url().optional(),
    tags: z.array(z.string().trim().min(1)).optional(),
    reviewBy: z.iso.date().optional(),
    enabled: z.boolean().default(true),
    rules: rulesSchema,
  })
  .strict();
const reportingSchema = z
  .object({
    uri: z
      .url()
      .refine(
        (value) => !/[\x00-\x20\x7f;,]/.test(value),
        'Invalid reporting value',
      )
      .optional(),
    to: z
      .string()
      .regex(/^[A-Za-z0-9_-]+$/)
      .optional(),
  })
  .strict();
/** Complete configuration. Zod catches duplicate names and invalid rule sets. */
export const policyConfigSchema = z
  .object({
    base: baseSchema.default({}),
    ruleSets: z.array(ruleSetSchema).default([]),
    reporting: reportingSchema.optional(),
    mode: z.enum(['enforce', 'report-only']).default('enforce'),
  })
  .strict()
  .superRefine((config, ctx) => {
    const names = new Set<string>();
    config.ruleSets.forEach((rule, i) => {
      if (names.has(rule.name))
        ctx.addIssue({
          code: 'custom',
          path: ['ruleSets', i, 'name'],
          message: `Duplicate rule set name: ${rule.name}`,
        });
      names.add(rule.name);
    });
  });
export type SourceEntry = z.output<typeof sourceEntrySchema>;
export type Rules = z.output<typeof rulesSchema>;
export type ResourceKey = keyof typeof resourceDirectives;
export type RuleSetInput = z.input<typeof ruleSetSchema>;
export type RuleSet = z.output<typeof ruleSetSchema>;
export type PolicyConfig = z.input<typeof policyConfigSchema>;
export type NormalizedPolicyConfig = z.output<typeof policyConfigSchema>;
export type DirectiveName =
  | (typeof resourceDirectives)[ResourceKey]
  | (typeof baseDirectives)[keyof typeof baseDirectives]
  | 'upgrade-insecure-requests'
  | 'report-uri'
  | 'report-to';
