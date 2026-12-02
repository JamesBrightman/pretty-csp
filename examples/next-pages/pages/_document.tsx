import Document, {
  Head,
  Html,
  Main,
  NextScript,
  type DocumentContext,
} from 'next/document';

export default class MyDocument extends Document<{ nonce?: string }> {
  static async getInitialProps(ctx: DocumentContext) {
    const initial = await Document.getInitialProps(ctx);
    const header = ctx.req?.headers['x-nonce'];
    return {
      ...initial,
      nonce: typeof header === 'string' ? header : undefined,
    };
  }
  render() {
    const nonce = this.props.nonce;
    return (
      <Html>
        <Head nonce={nonce} />
        <body>
          <Main />
          <NextScript nonce={nonce} />
        </body>
      </Html>
    );
  }
}
