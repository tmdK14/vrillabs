import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Navbar from '../../../components/Navbar';

export default function AnalysisPage() {
  const { query } = useRouter();
  const { id } = query;

  return (
    <>
      <Head>
        <title>Analysis — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-3xl">

          <Link
            href="/lab"
            className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors duration-200 mb-10 inline-block"
          >
            ← Lab
          </Link>

          {/* Processing state */}
          <div className="anim-fade-up-1 border border-white/10 bg-white/[0.02] px-8 py-10 mb-8">
            <div className="flex items-center gap-4 mb-6">
              <span className="w-4 h-4 border border-white/40 border-t-white/80 rounded-full animate-spin" />
              <p className="text-[11px] tracking-[0.25em] uppercase text-white/40">
                Processing Analysis
              </p>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white mb-3">
              Your bloodwork is being analyzed
            </h1>
            <p className="text-[14px] text-white/40 leading-relaxed max-w-lg">
              Claude is extracting your biomarkers and generating your personalized
              insights. This typically takes under a minute.
            </p>

            <div className="mt-8 bg-white/[0.03] border border-white/10 px-4 py-3 font-mono text-xs text-white/30 break-all">
              <span className="text-white/15">SUBMISSION  </span>{id || '—'}
            </div>
          </div>

          {/* What's coming */}
          <div className="anim-fade-up-2 space-y-px">
            {[
              { label: 'Biomarker Extraction',       desc: 'All values parsed from your file' },
              { label: 'Health Insights',             desc: 'AI-generated observations on your panel' },
              { label: 'Personalized Peptide Stack',  desc: 'Protocol tailored to your results' },
            ].map(({ label, desc }) => (
              <div key={label} className="flex items-center gap-4 border border-white/[0.06] bg-white/[0.015] px-6 py-4">
                <span className="w-1.5 h-1.5 rounded-full bg-white/15 flex-shrink-0" />
                <div>
                  <p className="text-[13px] text-white/50 tracking-wide">{label}</p>
                  <p className="text-[11px] text-white/25">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-8 text-[11px] text-white/20 tracking-wide">
            You can bookmark this page — your results will appear here once ready.
          </p>
        </main>
      </div>
    </>
  );
}
