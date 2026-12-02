import { headers } from 'next/headers';

export default async function Page() {
  // Reading request headers makes this page dynamically rendered.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <main>
      <h1>Next App Router</h1>
      <script
        nonce={nonce}
        dangerouslySetInnerHTML={{
          __html: "document.body.dataset.ready = 'true'",
        }}
      />
    </main>
  );
}
