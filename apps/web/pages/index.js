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
        <title>VRIL Labs — Autonomous Research. Real-World Validation.</title>
        <meta
          name="description"
          content="AI-powered scientific auditing and experimentation. Autonomous research, real-world validation."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon"            type="image/png" href="/logo.png" />
        <link rel="apple-touch-icon"                 href="/logo.png" />

        {/* Open Graph */}
        <meta property="og:type"        content="website" />
        <meta property="og:title"       content="VRIL Labs" />
        <meta property="og:description" content="Autonomous research. Real-world validation." />
        <meta property="og:site_name"   content="VRIL Labs" />

        {/* Twitter */}
        <meta name="twitter:card"        content="summary_large_image" />
        <meta name="twitter:title"       content="VRIL Labs" />
        <meta name="twitter:description" content="Autonomous research. Real-world validation." />
      </Head>

      {/* Full-bleed black shell — var(--f--sans) cascades to all children */}
      <div className="relative w-full min-h-screen bg-black overflow-hidden"
           style={{ fontFamily: 'var(--f--sans)' }}>
        <Navbar />
        <Hero />
      </div>
    </>
  );
}
