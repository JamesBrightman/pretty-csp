import React from 'react';
import Layout from '@theme/Layout';
import PolicyPlayground from '../components/PolicyPlayground';

export default function PlaygroundPage() {
  return (
    <Layout
      title="Playground"
      description="Try CSP as code: edit a TypeScript policy, compose rule sets, test requests, and inspect the generated header."
    >
      <PolicyPlayground />
    </Layout>
  );
}
