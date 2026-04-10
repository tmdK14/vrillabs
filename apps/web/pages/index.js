import Head from 'next/head';
import Navbar from '../components/Navbar';
import Hero from '../components/Hero';

/**
 * Landing page for VRIL Labs.
 *
 * This page intentionally does NOT use the <Layout> sidebar component —
 * it is a standalone full-screen experience.
 *
 * The bloodwork submission form has been moved to /upload.
 */
export default function LandingPage() {
  return (
    <>
      <Head>
        <title>VRIL Labs</title>
        <meta name="description"  content="Submit your lab results. Receive a precision peptide protocol." />
        <meta name="viewport"     content="width=device-width, initial-scale=1" />

        {/* Open Graph */}
        <meta property="og:type"        content="website" />
        <meta property="og:url"         content="https://vrillabs.com" />
        <meta property="og:title"       content="VRIL Labs" />
        <meta property="og:description" content="Submit your lab results. Receive a precision peptide protocol." />
        <meta property="og:image"       content="https://vrillabs.com/og.png" />

        {/* Twitter */}
        <meta name="twitter:card"        content="summary_large_image" />
        <meta name="twitter:title"       content="VRIL Labs" />
        <meta name="twitter:description" content="Submit your lab results. Receive a precision peptide protocol." />
        <meta name="twitter:image"       content="https://vrillabs.com/og.png" />
      </Head>

      {/* Full-bleed black shell — var(--f-sans) cascades to all children */}
      <div className="relative w-full min-h-screen bg-black overflow-hidden"
           style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />
        <Hero />
      </div>
    </>
  );
}
