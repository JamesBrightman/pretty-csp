import React, { useState } from 'react';
import Link from '@docusaurus/Link';
import CodeBlock from '@theme/CodeBlock';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import {
  definePolicy,
  defineRuleSet,
  sourceExpressions,
} from '../../../../dist/index.js';
import styles from './styles.module.css';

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
const base = {
  default: [sourceExpressions.self],
  images: [sourceExpressions.self],
  objects: [sourceExpressions.none],
  baseUri: [sourceExpressions.self],
  frameAncestors: [sourceExpressions.none],
};
const requestContext = { origin: 'https://shop.example.com', redirectCount: 0 };

function evaluateRequest(policy, directive, url) {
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
  const [mode, setMode] = useState('report-only');
  const [includeCdn, setIncludeCdn] = useState(true);
  const [includeApi, setIncludeApi] = useState(false);
  const [directive, setDirective] = useState('img-src');
  const [url, setUrl] = useState('https://cdn.example.com/product.jpg');
  const [expected, setExpected] = useState('allowed');
  const basePolicy = definePolicy({ base, mode });
  let policy = basePolicy;
  if (includeCdn) policy = policy.withRuleSet(imageCdn);
  if (includeApi) policy = policy.withRuleSet(appApi);
  const { result, error } = evaluateRequest(policy, directive, url);
  const passed = result?.status === expected;
  const controls = {
    includeCdn,
    includeApi,
    onCdnChange: setIncludeCdn,
    onApiChange: setIncludeApi,
  };

  const createCode = `import {
  definePolicy,
  sourceExpressions,
} from '@jamesbrightman/pretty-csp';

export const policy = definePolicy({
  mode: '${mode}',
  base: {
    default: [sourceExpressions.self],
    images: [sourceExpressions.self],
    objects: [sourceExpressions.none],
    baseUri: [sourceExpressions.self],
    frameAncestors: [sourceExpressions.none],
  },
});

console.log(policy.headerName, policy.toHeader());`;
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
          request. Change the controls to see the code and results update
          together.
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
              Start with a same-origin policy. Friendly names map to CSP
              directives; your server sends the generated header.
            </p>
            <label className={styles.mode}>
              Delivery mode
              <select
                value={mode}
                onChange={(event) => setMode(event.target.value)}
              >
                <option value="report-only">Report only</option>
                <option value="enforce">Enforce</option>
              </select>
            </label>
            <div className={styles.workspace}>
              <div className={styles.code}>
                <h3>
                  Code <span>base-policy.mjs</span>
                </h3>
                <CodeBlock language="javascript">{createCode}</CodeBlock>
              </div>
              <div className={styles.output}>
                <h3>Response header</h3>
                <div aria-live="polite" aria-atomic="true">
                  <p className={styles.headerName}>{basePolicy.headerName}</p>
                  <pre className={styles.headerValue}>
                    {basePolicy.toHeader({ pretty: true })}
                  </pre>
                </div>
                <p className={styles.note}>
                  {mode === 'report-only'
                    ? 'Report-only mode lets the browser report violations without enforcing this policy.'
                    : 'Enforce mode tells the browser to block resources that violate this policy.'}
                </p>
                <Link to="/docs/integrations">
                  Set the header in your server →
                </Link>
              </div>
            </div>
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
                        .explain()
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
              Check a request against your extended policy. Try disabling the
              Image CDN: the same image should become blocked.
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
