import React, { useMemo, useState } from 'react';
import {
  definePolicy,
  defineRuleSet,
  sourceExpressions,
} from '../../../../dist/index.js';

const imageCdn = defineRuleSet({
  name: 'Image CDN',
  purpose: 'Serve product images',
  owner: 'web',
  rules: { images: ['https://cdn.example.com'] },
});

function makePolicy(includeImageCdn) {
  return definePolicy({
    base: {
      default: [sourceExpressions.self],
      images: [sourceExpressions.self],
      objects: [sourceExpressions.none],
      baseUri: [sourceExpressions.self],
      frameAncestors: [sourceExpressions.none],
    },
    ruleSets: includeImageCdn ? [imageCdn] : [],
    mode: 'report-only',
  });
}

export default function PolicyPlayground() {
  const [includeImageCdn, setIncludeImageCdn] = useState(true);
  const policy = useMemo(() => makePolicy(includeImageCdn), [includeImageCdn]);

  return (
    <div className="policy-playground">
      <label className="policy-toggle">
        <input
          type="checkbox"
          checked={includeImageCdn}
          onChange={(event) => setIncludeImageCdn(event.target.checked)}
        />
        Allow images from <code>cdn.example.com</code>
      </label>

      <p id="example-header" className="policy-label">
        Response header
      </p>
      <pre aria-labelledby="example-header" aria-live="polite">
        <code>{`${policy.headerName}: ${policy.toHeader()}`}</code>
      </pre>

      <details className="policy-sources">
        <summary>Source breakdown</summary>
        <table aria-label="Policy sources and contributing rule sets">
          <thead>
            <tr>
              <th scope="col">Directive</th>
              <th scope="col">Source</th>
              <th scope="col">Rule set</th>
            </tr>
          </thead>
          <tbody>
            {policy.explain().map(({ directive, source, ruleSet }) => (
              <tr key={JSON.stringify([directive, source, ruleSet])}>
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
      </details>
    </div>
  );
}
