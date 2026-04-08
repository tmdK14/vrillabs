import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';

export default function Layout({ title = 'VRIL', children }) {
  const router = useRouter();

  const navLinks = [
    { href: '/',      label: 'Submit Bloodwork' },
    { href: '/check', label: 'Check Status'     },
  ];

  return (
    <>
      <Head>
        <title>{title} — VRIL</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>

      <div className="flex min-h-screen">
        {/* ── Sidebar ─────────────────────────────────────────────────────── */}
        <aside
          className="fixed inset-y-0 left-0 w-60 bg-bg border-r border-border flex flex-col z-50 overflow-y-auto"
          style={{ width: 240 }}
        >
          {/* Brand */}
          <div className="px-5 py-[22px] border-b border-border flex-shrink-0">
            <Link href="/" className="flex items-center gap-2.5 no-underline">
              <img src="/logo.png" alt="VRIL" className="w-8 h-8 object-contain flex-shrink-0" />
              <div className="flex flex-col">
                <span className="font-mono text-[10.5px] font-bold tracking-[0.14em] uppercase leading-[1.3] text-text">
                  VRIL
                </span>
                <span className="font-mono text-[9px] text-faint tracking-[0.1em] uppercase mt-1">
                  Transcend the Threshold
                </span>
              </div>
            </Link>
          </div>

          {/* Nav */}
          <nav className="flex-1 py-2.5">
            <div className="mb-1">
              <span className="section-label block px-5 py-1.5">Portal</span>
              {navLinks.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className={[
                    'block px-5 py-[5px] text-[12.5px] no-underline transition-colors duration-150',
                    router.pathname === href
                      ? 'text-accent bg-surface'
                      : 'text-muted hover:text-text hover:bg-surface',
                  ].join(' ')}
                >
                  {label}
                </Link>
              ))}
            </div>
          </nav>

          {/* Footer */}
          <div className="px-5 py-4 border-t border-border flex-shrink-0">
            <p className="section-label mb-1">Admin</p>
            <Link
              href="/admin"
              className="font-mono text-[10.5px] font-bold text-text hover:underline no-underline"
            >
              Dashboard →
            </Link>
          </div>
        </aside>

        {/* ── Main ────────────────────────────────────────────────────────── */}
        <main className="ml-60 flex-1 min-w-0">
          <div className="max-w-3xl px-16 py-[72px] pb-28">
            {children}
          </div>
        </main>
      </div>
    </>
  );
}
