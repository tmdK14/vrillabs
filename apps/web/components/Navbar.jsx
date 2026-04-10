import { useState } from 'react';
import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';

const NAV_LINKS = [
  { label: 'SHOP',    href: 'https://vrilpeptides.shop',            external: true  },
  { label: 'GITHUB',  href: 'https://github.com/devrilled/vril-ai', external: true  },
  { label: 'CONTACT', href: 'https://discord.gg/SYcbTDRf',          external: true  },
];

const linkCls  = 'text-[17px] tracking-[0.18em] uppercase text-white/55 hover:text-white transition-colors duration-200 no-underline';
const mLinkCls = 'text-[20px] tracking-[0.18em] uppercase text-white/60 hover:text-white transition-colors duration-200 no-underline';

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: session } = useSession();

  return (
    <header className="fixed top-0 inset-x-0 z-50">
      {/* Top scrim */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0) 100%)' }}
        aria-hidden="true"
      />

      {/* Top bar */}
      <div className="relative flex items-center justify-between px-6 md:px-12 lg:px-16 h-[68px]">

        {/* Logo */}
        <Link
          href="/"
          className="flex items-center gap-2.5 leading-none no-underline select-none hover:opacity-70 transition-opacity duration-200"
          aria-label="VRIL Labs — Home"
        >
          <img src="/logo.png" alt="VRIL logo" className="w-6 h-6 object-contain" />
          <span
            className="tracking-[0.06em] uppercase text-white"
            style={{ fontFamily: 'var(--f-sans)', fontSize: '1.9rem', lineHeight: 1 }}
          >
            VRIL
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-9" aria-label="Main navigation">
          {session ? (
            <>
              <Link href="/lab/history" className={linkCls}>HISTORY</Link>
              {session.user.avatar ? (
                <img
                  src={session.user.avatar}
                  alt={session.user.username || session.user.name}
                  className="w-6 h-6 rounded-full opacity-70"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-white/10" />
              )}
              <button
                onClick={() => signOut({ callbackUrl: '/' })}
                className={linkCls}
              >
                SIGN OUT
              </button>
            </>
          ) : (
            <>
              <Link href="/lab" className={linkCls}>LAB</Link>
              {NAV_LINKS.map(({ label, href }) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={linkCls}>
                  {label}
                </a>
              ))}
            </>
          )}
        </nav>

        {/* Hamburger */}
        <button
          className="md:hidden flex flex-col items-center justify-center gap-[5px] w-9 h-9"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
        >
          <span className={`block w-6 h-[1.5px] bg-white origin-center transition-all duration-200 ${menuOpen ? 'rotate-45 translate-y-[6.5px]' : ''}`} />
          <span className={`block w-6 h-[1.5px] bg-white transition-all duration-200 ${menuOpen ? 'opacity-0 scale-x-0' : ''}`} />
          <span className={`block w-6 h-[1.5px] bg-white origin-center transition-all duration-200 ${menuOpen ? '-rotate-45 -translate-y-[6.5px]' : ''}`} />
        </button>
      </div>

      {/* Mobile menu */}
      <div
        className={`md:hidden overflow-hidden transition-all duration-300 ease-in-out ${menuOpen ? 'max-h-80 opacity-100' : 'max-h-0 opacity-0'}`}
        aria-hidden={!menuOpen}
      >
        <nav
          className="relative bg-black/95 border-t border-white/10 px-6 pt-5 pb-6 flex flex-col gap-5"
          aria-label="Mobile navigation"
        >
          {session ? (
            <>
              <Link href="/lab/history" className={mLinkCls} onClick={() => setMenuOpen(false)}>HISTORY</Link>
              <button
                onClick={() => { setMenuOpen(false); signOut({ callbackUrl: '/' }); }}
                className={mLinkCls + ' text-left'}
              >
                SIGN OUT
              </button>
            </>
          ) : (
            <>
              <Link href="/lab" className={mLinkCls} onClick={() => setMenuOpen(false)}>LAB</Link>
              {NAV_LINKS.map(({ label, href }) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={mLinkCls} onClick={() => setMenuOpen(false)}>
                  {label}
                </a>
              ))}
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

