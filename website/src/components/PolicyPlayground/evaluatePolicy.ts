import { parse } from '@babel/parser';
import type { Expression, Program, Statement, ModuleDeclaration } from 'estree';
import type { Policy } from '../../../../src/core';

type PolicyExpression =
  | Expression
  | {
      type:
        | 'TSAsExpression'
        | 'TSSatisfiesExpression'
        | 'TSNonNullExpression'
        | 'TSTypeAssertion'
        | 'TSInstantiationExpression';
      expression: PolicyExpression;
    };

type PolicyApi = Pick<
  typeof import('../../../../src/index'),
  | 'Policy'
  | 'definePolicy'
  | 'defineRuleSet'
  | 'SELF'
  | 'NONE'
  | 'NONCE'
  | 'STRICT_DYNAMIC'
  | 'REPORT_SAMPLE'
  | 'WASM_UNSAFE_EVAL'
  | 'unsafeInline'
  | 'unsafeEval'
  | 'unsafeHashes'
  | 'cspHash'
>;

/** Interpret policy declarations without running arbitrary browser JavaScript. */
export function evaluatePolicy(source: string, api: PolicyApi): Policy {
  if (source.length > 32000)
    throw new Error('Keep the policy example under 32,000 characters.');
  const program = parse(source, {
    sourceType: 'module',
    plugins: ['typescript', 'estree'],
  }).program as unknown as Program;
  const helpers = {
    definePolicy: api.definePolicy,
    defineRuleSet: api.defineRuleSet,
    SELF: api.SELF,
    NONE: api.NONE,
    NONCE: api.NONCE,
    STRICT_DYNAMIC: api.STRICT_DYNAMIC,
    REPORT_SAMPLE: api.REPORT_SAMPLE,
    WASM_UNSAFE_EVAL: api.WASM_UNSAFE_EVAL,
    unsafeInline: api.unsafeInline,
    unsafeEval: api.unsafeEval,
    unsafeHashes: api.unsafeHashes,
    cspHash: api.cspHash,
  };
  const bindings = new Map<string, unknown>();
  const callable = new Set<unknown>(
    Object.values(helpers).filter((value) => typeof value === 'function'),
  );
  let defaultPolicy: unknown;

  function read(node: PolicyExpression): unknown {
    switch (node.type) {
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
      case 'TSTypeAssertion':
      case 'TSInstantiationExpression':
        return read(node.expression);
      case 'Literal':
        if ('regex' in node || typeof node.value === 'bigint') break;
        return node.value;
      case 'Identifier':
        if (!bindings.has(node.name))
          throw new Error(
            `Unknown value: ${node.name}. Import pretty-csp helpers or declare this value first.`,
          );
        return bindings.get(node.name);
      case 'ArrayExpression':
        return node.elements.flatMap((element) => {
          if (!element)
            throw new Error('Source lists cannot contain empty entries.');
          if (element.type !== 'SpreadElement') return [read(element)];
          const value = read(element.argument);
          if (!Array.isArray(value))
            throw new Error('Only arrays can be spread into a source list.');
          return value;
        });
      case 'ObjectExpression': {
        const object: Record<string, unknown> = Object.create(null);
        for (const property of node.properties) {
          if (property.type === 'SpreadElement') {
            const value = read(property.argument);
            if (!value || typeof value !== 'object' || Array.isArray(value))
              throw new Error('Only policy objects can be spread here.');
            for (const [key, entry] of Object.entries(value))
              object[key] = entry;
            continue;
          }
          if (
            property.computed ||
            property.kind !== 'init' ||
            property.method ||
            property.value.type === 'AssignmentPattern'
          )
            throw new Error('Use plain properties in policy objects.');
          const key =
            property.key.type === 'Identifier'
              ? property.key.name
              : property.key.type === 'Literal'
                ? String(property.key.value)
                : '';
          if (!key || ['__proto__', 'constructor', 'prototype'].includes(key))
            throw new Error('Unsupported policy property.');
          object[key] = read(property.value as Expression);
        }
        return object;
      }
      case 'CallExpression': {
        const args = node.arguments.map((argument) => {
          if (argument.type === 'SpreadElement')
            throw new Error('Pass helper arguments explicitly.');
          return read(argument);
        });
        if (node.callee.type === 'Identifier') {
          const helper = read(node.callee);
          if (typeof helper === 'function' && callable.has(helper))
            return Reflect.apply(helper, undefined, args);
        }
        if (
          node.callee.type === 'MemberExpression' &&
          !node.callee.computed &&
          node.callee.property.type === 'Identifier'
        ) {
          const target = read(node.callee.object as Expression);
          const method = node.callee.property.name;
          if (
            target instanceof api.Policy &&
            (method === 'withRuleSet' || method === 'without')
          )
            return Reflect.apply(target[method], target, args);
        }
        throw new Error(
          'Use definePolicy(), defineRuleSet(), source helpers, withRuleSet(), or without().',
        );
      }
    }
    throw new Error(
      `Unsupported ${node.type}. Use policy declarations, objects, arrays, and pretty-csp helpers.`,
    );
  }

  function statement(node: Statement | ModuleDeclaration): void {
    if (
      ['TSTypeAliasDeclaration', 'TSInterfaceDeclaration'].includes(node.type)
    )
      return;
    if (node.type === 'ImportDeclaration') {
      if ('importKind' in node && node.importKind === 'type') return;
      if (node.source.value !== '@jamesbrightman/pretty-csp')
        throw new Error(
          'This editor supports imports from @jamesbrightman/pretty-csp. Keep the policy in this file.',
        );
      for (const specifier of node.specifiers) {
        if ('importKind' in specifier && specifier.importKind === 'type')
          continue;
        if (specifier.type !== 'ImportSpecifier')
          throw new Error('Use named imports for pretty-csp helpers.');
        const name =
          specifier.imported.type === 'Identifier'
            ? specifier.imported.name
            : specifier.imported.value;
        if (typeof name !== 'string' || !Object.hasOwn(helpers, name))
          throw new Error(`Unsupported helper: ${name}.`);
        bindings.set(
          specifier.local.name,
          helpers[name as keyof typeof helpers],
        );
      }
      return;
    }
    if (node.type === 'ExportNamedDeclaration' && node.declaration)
      return statement(node.declaration);
    if (
      node.type === 'ExportDefaultDeclaration' &&
      node.declaration.type !== 'FunctionDeclaration' &&
      node.declaration.type !== 'ClassDeclaration'
    ) {
      defaultPolicy = read(node.declaration);
      return;
    }
    if (node.type === 'VariableDeclaration') {
      for (const declaration of node.declarations) {
        if (declaration.id.type !== 'Identifier' || !declaration.init)
          throw new Error('Declare values with const name = value.');
        bindings.set(declaration.id.name, read(declaration.init));
      }
      return;
    }
    throw new Error(
      'Keep this editor to policy declarations. Export a policy with export const policy = definePolicy({...}).',
    );
  }
  for (const node of program.body) statement(node);
  const policy = defaultPolicy ?? bindings.get('policy');
  if (!(policy instanceof api.Policy))
    throw new Error('Export a policy created with definePolicy().');
  return policy;
}
