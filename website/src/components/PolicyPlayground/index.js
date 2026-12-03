import React, { useMemo, useState } from 'react';
import Link from '@docusaurus/Link';
import CodeBlock from '@theme/CodeBlock';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import * as policyApi from '../../../../dist/index.js';
import { evaluatePolicy } from './evaluatePolicy';
import LiveEditor from './LiveEditor';
import styles from './styles.module.css';

const { defineRuleSet } = policyApi;
const imageCdn = defineRuleSet({
  name: 'Image CDN',
  purpose: 'Serve product images',
  owner: 'web',
  rules: { images: ['https://cdn.example.com'] },
});
const appApi = defineRuleSet({
  name: 'Application API',
  purpose: 'Fetch product data',
  owner: 'web',
  rules: { connect: ['https://api.example.com'] },
});
const initialPolicySource = `import {
  definePolicy,
  sourceExpressions,
} from '@jamesbrightman/pretty-csp';

export const policy = definePolicy({
  base: {
    default: [sourceExpressions.self],
    images: [sourceExpressions.self],
    objects: [sourceExpressions.none],
    baseUri: [sourceExpressions.self],
    frameAncestors: [sourceExpressions.none],
  },
});`;
const requestContext = { origin: 'https://shop.example.com', redirectCount: 0 };

function errorText(error) {
  return error.issues
    ? error.issues
        .map((issue) => `${issue.path.join('.') || 'Policy'}: ${issue.message}`)
        .join('\n')
    : error.message;
}

function evaluateRequest(policy, directive, url) {
  if (!policy)
    return {
      error: 'Fix the policy in the Create tab before testing requests.',
    };
  try {
    return { result: policy.allows(directive, url, requestContext) };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : 'Unable to check this request.',
    };
  }
}

function RuleSetControls({ includeCdn, includeApi, onCdnChange, onApiChange }) {
  return (
    <fieldset className={styles.ruleSets}>
      <legend>Active rule sets</legend>
      <label>
        <input
          type="checkbox"
          checked={includeCdn}
          onChange={(event) => onCdnChange(event.target.checked)}
        />
        Image CDN <span>cdn.example.com</span>
      </label>
      <label>
        <input
          type="checkbox"
          checked={includeApi}
          onChange={(event) => onApiChange(event.target.checked)}
        />
        Application API <span>api.example.com</span>
      </label>
    </fieldset>
  );
}

export default function PolicyPlayground() {
  const [policySource, setPolicySource] = useState(initialPolicySource);
  const [copyResult, setCopyResult] = useState(null);
  const [includeCdn, setIncludeCdn] = useState(true);
  const [includeApi, setIncludeApi] = useState(false);
  const [directive, setDirective] = useState('img-src');
  const [url, setUrl] = useState('https://cdn.example.com/product.jpg');
  const [expected, setExpected] = useState('allowed');
  const evaluation = useMemo(() => {
    try {
      const policy = evaluatePolicy(policySource, policyApi);
      return { policy, header: policy.toHeader() };
    } catch (error) {
      return { error: errorText(error) };
    }
  }, [policySource]);
  const basePolicy = evaluation.policy;
  let policy = basePolicy;
  let compositionError;
  try {
    if (policy && includeCdn) policy = policy.withRuleSet(imageCdn);
    if (policy && includeApi) policy = policy.withRuleSet(appApi);
  } catch (error) {
    policy = undefined;
    compositionError = errorText(error);
  }
  const { result, error } = compositionError
    ? { error: compositionError }
    : evaluateRequest(policy, directive, url);
  const passed = result?.status === expected;
  const controls = {
    includeCdn,
    includeApi,
    onCdnChange: setIncludeCdn,
    onApiChange: setIncludeApi,
  };

  async function copyHeader() {
    try {
      await globalThis.navigator.clipboard.writeText(evaluation.header);
      setCopyResult({ value: evaluation.header, label: 'Copied' });
    } catch {
      setCopyResult({ value: evaluation.header, label: 'Copy failed' });
    }
  }
  const extendCode = `import { defineRuleSet } from '@jamesbrightman/pretty-csp';
import { policy as basePolicy } from './base-policy.mjs';

const imageCdn = defineRuleSet({
  name: 'Image CDN',
  purpose: 'Serve product images',
  owner: 'web',
  rules: { images: ['https://cdn.example.com'] },
});

const appApi = defineRuleSet({
  name: 'Application API',
  purpose: 'Fetch product data',
  owner: 'web',
  rules: { connect: ['https://api.example.com'] },
});

export const policy = basePolicy${includeCdn ? '\n  .withRuleSet(imageCdn)' : ''}${includeApi ? '\n  .withRuleSet(appApi)' : ''};

console.table(policy.explain());`;
  const testCode = `import assert from 'node:assert/strict';
import { test } from 'node:test';
import { policy } from './policy.mjs';

test('checks the expected resource permission', () => {
  const result = policy.allows(
    ${JSON.stringify(directive)},
    ${JSON.stringify(url)},
    { origin: 'https://shop.example.com', redirectCount: 0 },
  );

  assert.equal(result.status, '${expected}');
});`;

  return (
    <main className={styles.page}>
      <header className={styles.intro}>
        <h1>Playground</h1>
        <p>
          Create a readable policy, extend it with rule sets, and test a
          request. Edit the policy or toggle a rule set to see the results
          update.
        </p>
      </header>
      <Tabs defaultValue="create" lazy>
        <TabItem
          value="create"
          label="1. Create"
          attributes={{ 'aria-label': 'Create a readable policy' }}
        >
          <section aria-labelledby="create-heading">
            <h2 id="create-heading">Readable from the start</h2>
            <p>
              Edit the policy on the left. The generated Content-Security-Policy
              header updates on the right.
            </p>
            <div className={`${styles.workspace} ${styles.editorWorkspace}`}>
              <div>
                <div className={styles.editorToolbar}>
                  <h3>
                    Policy <span>base-policy.mjs</span>
                  </h3>
                  <button
                    type="button"
                    disabled={policySource === initialPolicySource}
                    onClick={() => setPolicySource(initialPolicySource)}
                  >
                    Reset
                  </button>
                </div>
                <LiveEditor
                  value={policySource}
                  onChange={setPolicySource}
                  label="Policy code"
                />
              </div>
              <div>
                <div className={styles.editorToolbar}>
                  <h3>
                    CSP header <span>read only</span>
                  </h3>
                  <button
                    type="button"
                    disabled={!evaluation.header}
                    onClick={copyHeader}
                  >
                    {evaluation.header &&
                    copyResult?.value === evaluation.header
                      ? copyResult.label
                      : 'Copy value'}
                  </button>
                </div>
                <LiveEditor
                  value={
                    evaluation.header
                      ? `Content-Security-Policy:\n  ${evaluation.header.replaceAll('; ', ';\n  ')}`
                      : ''
                  }
                  label="Generated CSP header"
                  readOnly
                  language="csp"
                />
                <p className={styles.note}>
                  Formatted for reading. Copy value gives you the single-line
                  HTTP header value.
                </p>
              </div>
            </div>
            {evaluation.error ? (
              <p className={`${styles.note} ${styles.fail}`} role="status">
                {evaluation.error}
              </p>
            ) : null}
            <Link to="/docs/integrations">Set the header in your server →</Link>
          </section>
        </TabItem>
        <TabItem
          value="extend"
          label="2. Extend"
          attributes={{ 'aria-label': 'Extend with reusable rule sets' }}
        >
          <section aria-labelledby="extend-heading">
            <h2 id="extend-heading">Permissions with a purpose</h2>
            <p>
              Add reusable rule sets to the base policy from step 1. Each rule
              set records its name and purpose, so you can see where permissions
              came from.
            </p>
            <RuleSetControls {...controls} />
            <div className={styles.workspace}>
              <div className={styles.code}>
                <h3>
                  Code <span>policy.mjs</span>
                </h3>
                <CodeBlock language="javascript">{extendCode}</CodeBlock>
              </div>
              <div className={styles.output}>
                <h3>
                  Source breakdown <span>policy.explain()</span>
                </h3>
                <div className={styles.tableScroll}>
                  <table
                    className={styles.sources}
                    aria-label="Permissions and their contributing rule sets"
                  >
                    <thead>
                      <tr>
                        <th scope="col">Directive</th>
                        <th scope="col">Source</th>
                        <th scope="col">From</th>
                      </tr>
                    </thead>
                    <tbody>
                      {policy
                        ?.explain()
                        .map(({ directive, source, ruleSet }) => (
                          <tr
                            key={JSON.stringify([directive, source, ruleSet])}
                          >
                            <td>
                              <code>{directive}</code>
                            </td>
                            <td>
                              <code>{source}</code>
                            </td>
                            <td>{ruleSet}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                {!policy ? (
                  <p className={styles.fail}>
                    {compositionError ??
                      'Fix the policy in the Create tab to see its sources.'}
                  </p>
                ) : null}
                <p className={styles.note}>
                  The base policy stays unchanged. Adding a rule set returns a
                  new policy; duplicate sources share one header entry.
                </p>
                <Link to="/docs/concepts">How composition works →</Link>
              </div>
            </div>
          </section>
        </TabItem>
        <TabItem
          value="test"
          label="3. Test"
          attributes={{ 'aria-label': 'Test resource permissions' }}
        >
          <section aria-labelledby="test-heading">
            <h2 id="test-heading">Make permissions testable</h2>
            <p>
              Check a request against your extended policy. Toggle a rule set
              and compare the decision with your expected result.
            </p>
            <RuleSetControls {...controls} />
            <div className={styles.request}>
              <label>
                Resource
                <select
                  value={directive}
                  onChange={(event) => setDirective(event.target.value)}
                >
                  <option value="img-src">Image</option>
                  <option value="connect-src">API connection</option>
                  <option value="script-src">Script</option>
                </select>
              </label>
              <label className={styles.url}>
                Request URL
                <input
                  type="url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  spellCheck="false"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'request-error' : undefined}
                />
              </label>
              <label>
                Expected decision
                <select
                  value={expected}
                  onChange={(event) => setExpected(event.target.value)}
                >
                  <option value="allowed">Allowed</option>
                  <option value="blocked">Blocked</option>
                </select>
              </label>
            </div>
            <div className={styles.workspace}>
              <div className={styles.code}>
                <h3>
                  Code <span>policy.test.mjs</span>
                </h3>
                <CodeBlock language="javascript">{testCode}</CodeBlock>
                <p className={styles.note}>
                  Run with <code>node --test policy.test.mjs</code>.
                </p>
              </div>
              <div className={styles.output}>
                <h3>Live result</h3>
                <div aria-live="polite" aria-atomic="true">
                  {error ? (
                    <p id="request-error" className={styles.fail}>
                      Enter a complete request URL to run the check. {error}
                    </p>
                  ) : (
                    <>
                      <p
                        className={`${styles.decision} ${passed ? styles.pass : styles.fail}`}
                      >
                        {passed ? '✓ Pass' : '✕ Fail'}{' '}
                        <span>Request {result.status}</span>
                      </p>
                      <dl className={styles.result}>
                        <dt>Expected</dt>
                        <dd>{expected}</dd>
                        <dt>Actual</dt>
                        <dd>{result.status}</dd>
                        <dt>Effective directive</dt>
                        <dd>
                          <code>
                            {result.effectiveDirective ?? 'Not resolved'}
                          </code>
                        </dd>
                        {result.matchedSource ? (
                          <>
                            <dt>Matched source</dt>
                            <dd>
                              <code>{result.matchedSource}</code>
                            </dd>
                          </>
                        ) : null}
                        {result.contributors?.length ? (
                          <>
                            <dt>Contributed by</dt>
                            <dd>
                              {Array.from(
                                new Set(
                                  result.contributors.map((row) => row.ruleSet),
                                ),
                              ).join(', ')}
                            </dd>
                          </>
                        ) : null}
                      </dl>
                      {result.reason ? (
                        <p className={styles.note}>{result.reason}</p>
                      ) : null}
                    </>
                  )}
                </div>
                <p className={styles.note}>
                  Page origin: <code>https://shop.example.com</code>. This
                  example assumes no redirects. Missing context can make a
                  result indeterminate.
                </p>
                <Link to="/docs/testing">Use Vitest or Jest matchers →</Link>
              </div>
            </div>
          </section>
        </TabItem>
      </Tabs>
      <footer className={styles.footer}>
        Uses the real pretty-csp APIs. These checks model permissions; verify
        enforcement in your browsers.{' '}
        <Link to="/docs/security-model">See the limits.</Link>
      </footer>
    </main>
  );
}
