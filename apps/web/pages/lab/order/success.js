import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../../../components/Navbar';

export default function OrderSuccess() {
  return (
    <>
      <Head>
        <title>Order Confirmed — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        <main className="flex flex-col items-center justify-center min-h-screen px-8 text-center">
          <div className="anim-fade-up-1 mb-8">
            <p className="text-[11px] tracking-[0.35em] uppercase text-green-400/60 mb-4">
              Order Confirmed
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-white mb-4">
              Your test kit is on the way
            </h1>
            <p className="text-[14px] text-white/40 max-w-sm leading-relaxed">
              We'll ship your biomarker test kit within 2 business days. Once your
              results are ready, they'll appear automatically in your Lab.
            </p>
          </div>

          <Link
            href="/lab"
            className="inline-flex items-center gap-2 text-[12px] tracking-[0.22em] uppercase text-white/50 hover:text-white transition-colors duration-200"
          >
            Back to Lab
            <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </Link>
        </main>
      </div>
    </>
  );
}
