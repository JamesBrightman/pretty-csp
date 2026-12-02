/** Request-time rendering is necessary for a fresh CSP nonce. */
export function getServerSideProps() {
  return { props: {} };
}

export default function Home() {
  return (
    <main>
      <h1>Next Pages Router</h1>
    </main>
  );
}
