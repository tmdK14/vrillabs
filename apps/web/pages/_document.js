import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        {/* Favicon */}
        <link rel="icon"             type="image/png" href="/logo.png" />
        <link rel="apple-touch-icon"                  href="/logo.png" />

        {/* Default viewport — individual pages can override via next/head */}
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />

        {/* Default Open Graph — individual pages override via next/head */}
        <meta property="og:site_name"   content="VRIL Labs" />
        <meta property="og:type"        content="website" />
        <meta property="og:url"         content="https://vrillabs.com" />
        <meta property="og:title"       content="VRIL Labs" />
        <meta property="og:description" content="Submit your lab results. Receive a precision peptide protocol." />
        <meta property="og:image"       content="https://vrillabs.com/og.png" />
        <meta property="og:image:width"  content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:type"   content="image/png" />

        {/* Twitter Card */}
        <meta name="twitter:card"        content="summary_large_image" />
        <meta name="twitter:site"        content="@vrillabs" />
        <meta name="twitter:title"       content="VRIL Labs" />
        <meta name="twitter:description" content="Submit your lab results. Receive a precision peptide protocol." />
        <meta name="twitter:image"       content="https://vrillabs.com/og.png" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
