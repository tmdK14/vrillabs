import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';

export default function Layout({ title = 'VRIL', children }) {
  const router   = useRouter();
  const [open, setOpen] = useState(false);

  // Close drawer on route change
  useEffect(() => { setOpen(false); }, [router.pathname]);

  const navLinks = [
    { href: '/',      label: 'Submit Bloodwork' },
    { href: '/check', label: 'Check Status'     },
  ];

  const SidebarContent = () => (
    <>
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
                'block px-5 py-2 text-[13px] no-underline transition-colors duration-150',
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
    </>
  );

  return (
    <>
      <Head>
        <title>{title} — VRIL</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
        <link rel="apple-touch-icon" href="/logo.png" />
      </Head>

      <div className="flex min-h-screen">

        {/* ── Desktop sidebar (≥768px) ────────────────────────────────────── */}
        <aside className="hidden md:flex fixed inset-y-0 left-0 w-60 bg-bg border-r border-border flex-col z-50 overflow-y-auto">
          <SidebarContent />
        </aside>

        {/* ── Mobile: top bar ─────────────────────────────────────────────── */}
        <header className="md:hidden fixed top-0 inset-x-0 z-50 h-12 bg-bg border-b border-border flex items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 no-underline">
            <img src="/logo.png" alt="VRIL" className="w-6 h-6 object-contain" />
            <span className="font-mono text-[10.5px] font-bold tracking-[0.14em] uppercase text-text">VRIL</span>
          </Link>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
            className="w-8 h-8 flex flex-col items-center justify-center gap-1.5"
          >
            <span className={`block w-5 h-px bg-text transition-all duration-200 origin-center ${open ? 'rotate-45 translate-y-[3.5px]' : ''}`} />
            <span className={`block w-5 h-px bg-text transition-all duration-200 ${open ? 'opacity-0' : ''}`} />
            <span className={`block w-5 h-px bg-text transition-all duration-200 origin-center ${open ? '-rotate-45 -translate-y-[3.5px]' : ''}`} />
          </button>
        </header>

        {/* ── Mobile: slide-in drawer ──────────────────────────────────────── */}
        {open && (
          <div className="md:hidden fixed inset-0 z-40" onClick={() => setOpen(false)}>
            <div className="absolute inset-0 bg-black/60" />
          </div>
        )}
        <aside
          className={[
            'md:hidden fixed top-12 bottom-0 left-0 w-64 bg-bg border-r border-border flex flex-col z-50 overflow-y-auto transition-transform duration-200',
            open ? 'translate-x-0' : '-translate-x-full',
          ].join(' ')}
        >
          <SidebarContent />
        </aside>

        {/* ── Main ────────────────────────────────────────────────────────── */}
        <main className="w-full md:ml-60 flex-1 min-w-0">
          <div className="max-w-3xl px-5 pt-16 pb-20 md:px-16 md:pt-[72px] md:pb-28">
            {children}
          </div>
        </main>

      </div>
    </>
  );
}
