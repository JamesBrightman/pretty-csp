import React from 'react';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';

export default function Home() {
  return (
    <Layout description="CSP as code for TypeScript applications. Compose reusable policies, test permissions, and generate the response header.">
      <main className="home">
        <section className="home-intro" aria-labelledby="home-title">
          <p className="home-wordmark">
            pretty-csp <span aria-hidden="true">★</span>
          </p>
          <h1 id="home-title">CSP as code.</h1>
          <p className="home-description">
            Keep your Content Security Policy alongside your application code.
            Compose named rule sets, test permissions, and review changes in
            version control. Generate the response header from your policy.
          </p>
          <div className="home-actions">
            <Link className="button button--primary" to="/docs/getting-started">
              Get started
            </Link>
            <Link to="/playground">Try the playground</Link>
          </div>
        </section>

        <nav className="home-docs" aria-labelledby="home-docs-title">
          <h2 id="home-docs-title">Explore the docs</h2>
          <ul>
            <li>
              <Link to="/docs/concepts">Concepts</Link>
              <span>Readable, extendable, testable policies</span>
            </li>
            <li>
              <Link to="/docs/api">API reference</Link>
              <span>Build, render, and review a policy</span>
            </li>
            <li>
              <Link to="/docs/testing">Testing policies</Link>
              <span>Assert which requests should pass</span>
            </li>
          </ul>
        </nav>
      </main>
    </Layout>
  );
}
