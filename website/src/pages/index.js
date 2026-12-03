import React from 'react';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';

export default function Home() {
  return (
    <Layout description="Build and review Content Security Policies in TypeScript.">
      <main className="home">
        <section className="home-intro" aria-labelledby="home-title">
          <p className="home-wordmark">
            pretty-csp <span aria-hidden="true">★</span>
          </p>
          <h1 id="home-title">Build and review Content Security Policies</h1>
          <p className="home-description">
            Build a readable policy from named rule sets. Extend it as your app
            changes, and test which requests it allows before shipping.
          </p>
          <div className="home-actions">
            <Link className="button button--primary" to="/docs/getting-started">
              Get started
            </Link>
            <Link to="/docs#try-the-policy-builder">Try the playground</Link>
          </div>
        </section>

        <nav className="home-docs" aria-labelledby="home-docs-title">
          <h2 id="home-docs-title">Explore the docs</h2>
          <ul>
            <li>
              <Link to="/docs/concepts">Concepts</Link>
              <span>How policies and rule sets fit together</span>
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
