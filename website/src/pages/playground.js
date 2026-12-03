import React from 'react';
import Layout from '@theme/Layout';
import PolicyPlayground from '../components/PolicyPlayground';

export default function PlaygroundPage() {
  return (
    <Layout
      title="Playground"
      description="Create, extend, and test a Content Security Policy with live code examples."
    >
      <PolicyPlayground />
    </Layout>
  );
}
