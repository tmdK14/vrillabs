import { useState } from 'react';
import Link from 'next/link';

const NAV_LINKS = [
  {
    label: 'LAB',
    href: '/upload',
    external: false,
  },
  {
    label: 'SHOP',
    href: 'https://vrilpeptides.shop',
    external: true,
  },
  {
    label: 'GITHUB',
    href: 'https://github.com/devrilled/vrillabs', // placeholder — update when repo is public
    external: true,
  },
  {
    label: 'CONTACT',
    href: 'https://discord.gg/SYcbTDRf', // placeholder — replace with real Discord invite
    external: true,
  },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="fixed top-0 inset-x-0 z-50">
      {/* Scrim gradient — fades from black at top to transparent, keeps links readable */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0) 100%)' }}
        aria-hidden="true"
      />

      {/* Top bar */}
      <div className="relative flex items-center justify-between px-6 md:px-12 lg:px-16 h-[68px]">

        {/* ── Logo ─────────────────────────────────────────────────────── */}
        <Link
          href="/"
          className="leading-none tracking-[0.06em] uppercase text-white
                     hover:opacity-70 transition-opacity duration-200 no-underline select-none"
          style={{ fontFamily: 'var(--f--sans)', fontSize: '1.9rem' }}
          aria-label="VRIL Labs — Home"
        >
          VRIL
        </Link>

        {/* ── Desktop nav ──────────────────────────────────────────────── */}
        <nav className="hidden md:flex items-center gap-9" aria-label="Main navigation">
          {NAV_LINKS.map(({ label, href, external }) =>
            external ? (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[10.5px] font-bold tracking-[0.22em] uppercase
                           text-white/55 hover:text-white
                           transition-colors duration-200"
              >
                {label}
              </a>
            ) : (
              <Link
                key={label}
                href={href}
                className="font-mono text-[10.5px] font-bold tracking-[0.22em] uppercase
                           text-white/55 hover:text-white
                           transition-colors duration-200 no-underline"
              >
                {label}
              </Link>
            )
          )}
        </nav>

        {/* ── Mobile hamburger ─────────────────────────────────────────── */}
        <button
          className="md:hidden flex flex-col items-center justify-center gap-[5px] w-9 h-9"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
        >
          <span
            className={`block w-6 h-[1.5px] bg-white origin-center transition-all duration-200
                        ${menuOpen ? 'rotate-45 translate-y-[6.5px]' : ''}`}
          />
          <span
            className={`block w-6 h-[1.5px] bg-white transition-all duration-200
                        ${menuOpen ? 'opacity-0 scale-x-0' : ''}`}
          />
          <span
            className={`block w-6 h-[1.5px] bg-white origin-center transition-all duration-200
                        ${menuOpen ? '-rotate-45 -translate-y-[6.5px]' : ''}`}
          />
        </button>
      </div>

      {/* ── Mobile dropdown menu ─────────────────────────────────────────── */}
      <div
        className={`md:hidden overflow-hidden transition-all duration-300 ease-in-out
                    ${menuOpen ? 'max-h-64 opacity-100' : 'max-h-0 opacity-0'}`}
        aria-hidden={!menuOpen}
      >
        <nav
          className="relative bg-black/95 border-t border-white/10 px-6 pt-5 pb-6
                     flex flex-col gap-5"
          aria-label="Mobile navigation"
        >
          {NAV_LINKS.map(({ label, href, external }) =>
            external ? (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] font-bold tracking-[0.22em] uppercase
                           text-white/60 hover:text-white transition-colors duration-200"
                onClick={() => setMenuOpen(false)}
              >
                {label}
              </a>
            ) : (
              <Link
                key={label}
                href={href}
                className="font-mono text-[11px] font-bold tracking-[0.22em] uppercase
                           text-white/60 hover:text-white transition-colors duration-200 no-underline"
                onClick={() => setMenuOpen(false)}
              >
                {label}
              </Link>
            )
          )}
        </nav>
      </div>
    </header>
  );
}
