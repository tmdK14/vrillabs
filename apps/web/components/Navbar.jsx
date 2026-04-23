import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';

const NAV_LINKS = [
  { label: 'HOW IT WORKS', href: '/how-it-works',                        external: false },
  { label: 'LAB',          href: '/flow',                                 external: false },
  { label: 'SHOP',         href: 'https://vrilpeptides.com/',             external: true  },
  { label: 'TRIALS',       href: 'https://vrials.com',                    external: true  },
  { label: 'GITHUB',       href: 'https://github.com/devrilled/vril-ai', external: true  },
  { label: 'CONTACT',      href: 'https://discord.gg/W2f4wnnSwF',        external: true  },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { data: session } = useSession();

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 60);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const logoHref = '/';
  const alwaysVisible = !!session;

  const linkCls = 'text-[17px] tracking-[0.18em] uppercase text-white/55 hover:text-white transition-colors duration-200 no-underline';

  return (
    <header className="fixed top-0 inset-x-0 z-50 flex justify-center pointer-events-none">

      {/* ── Nav container — morphs to pill on scroll ─────────────────────── */}
      <div
        className="pointer-events-auto w-full transition-all duration-500"
        style={{
          margin:        (scrolled || alwaysVisible) ? '14px 24px 0' : '0',
          maxWidth:      (scrolled || alwaysVisible) ? '860px' : '100%',
          borderRadius:  (scrolled || alwaysVisible) ? '999px' : '0',
          background:    (scrolled || alwaysVisible) ? 'rgba(8,8,8,0.92)' : 'transparent',
          backdropFilter: (scrolled || alwaysVisible) ? 'blur(16px)' : 'none',
          border:        (scrolled || alwaysVisible) ? '1px solid rgba(255,255,255,0.08)' : 'none',
          boxShadow:     (scrolled || alwaysVisible) ? '0 4px 32px rgba(0,0,0,0.5)' : 'none',
        }}
      >
        {/* Top scrim — only when not scrolled and not logged in */}
        {!scrolled && !alwaysVisible && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.70) 0%, rgba(0,0,0,0) 100%)' }}
            aria-hidden="true"
          />
        )}

        {/* Bar content */}
        <div className="relative flex items-center justify-between px-6 md:px-8 h-[62px]">

          {/* Logo */}
          <Link
            href={logoHref}
            className="flex items-center gap-2 leading-none no-underline select-none hover:opacity-70 transition-opacity duration-200"
            aria-label="VRIL Labs — Home"
          >
            <img src="/logo.png" alt="VRIL logo" className="w-5 h-5 object-contain" />
            <span
              className="tracking-[0.06em] text-white"
              style={{ fontFamily: 'var(--f-sans)', fontSize: '1.4rem', lineHeight: 1 }}
            >
              vril
            </span>
          </Link>

          {/* Desktop nav */}
          <nav
            className="hidden md:flex items-center gap-8"
            aria-label="Main navigation"
            style={{
              opacity: (scrolled || alwaysVisible) ? 1 : 0,
              pointerEvents: (scrolled || alwaysVisible) ? 'auto' : 'none',
              transition: 'opacity 0.4s ease',
            }}
          >
            {session ? (
              <>
                <Link href="/how-it-works" className={linkCls}>HOW IT WORKS</Link>
                <Link href="/lab/history" className={linkCls}>HISTORY</Link>
                {session.user.avatar ? (
                  <img src={session.user.avatar} alt={session.user.username || session.user.name} className="w-5 h-5 rounded-full opacity-70" />
                ) : (
                  <div className="w-5 h-5 rounded-full bg-white/10" />
                )}
                <button onClick={() => signOut({ callbackUrl: '/' })} className={linkCls}>SIGN OUT</button>
              </>
            ) : (
              NAV_LINKS.map(({ label, href, external }) =>
                external ? (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={linkCls}>{label}</a>
                ) : (
                  <Link key={label} href={href} className={linkCls}>{label}</Link>
                )
              )
            )}
          </nav>

          {/* Hamburger */}
          <button
            className="md:hidden flex flex-col items-center justify-center gap-[5px] w-8 h-8"
            onClick={() => setMenuOpen(v => !v)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            <span className={`block w-5 h-[1.5px] bg-white origin-center transition-all duration-200 ${menuOpen ? 'rotate-45 translate-y-[6.5px]' : ''}`} />
            <span className={`block w-5 h-[1.5px] bg-white transition-all duration-200 ${menuOpen ? 'opacity-0 scale-x-0' : ''}`} />
            <span className={`block w-5 h-[1.5px] bg-white origin-center transition-all duration-200 ${menuOpen ? '-rotate-45 -translate-y-[6.5px]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <div
        className={`pointer-events-auto md:hidden fixed inset-x-4 top-[84px] overflow-hidden transition-all duration-300 ease-in-out rounded-2xl ${menuOpen ? 'max-h-80 opacity-100' : 'max-h-0 opacity-0'}`}
        style={{ background: 'rgba(8,8,8,0.96)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(16px)' }}
        aria-hidden={!menuOpen}
      >
        <nav className="px-6 pt-5 pb-6 flex flex-col gap-5" aria-label="Mobile navigation">
          {session ? (
            <>
              <Link href="/how-it-works" className="text-[16px] tracking-[0.14em] uppercase text-white/60 hover:text-white transition-colors no-underline" onClick={() => setMenuOpen(false)}>HOW IT WORKS</Link>
              <Link href="/lab/history" className="text-[16px] tracking-[0.14em] uppercase text-white/60 hover:text-white transition-colors no-underline" onClick={() => setMenuOpen(false)}>HISTORY</Link>
              <button onClick={() => { setMenuOpen(false); signOut({ callbackUrl: '/' }); }} className="text-left text-[16px] tracking-[0.14em] uppercase text-white/60 hover:text-white transition-colors">SIGN OUT</button>
            </>
          ) : (
            NAV_LINKS.map(({ label, href, external }) =>
              external ? (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="text-[20px] tracking-[0.18em] uppercase text-white/60 hover:text-white transition-colors no-underline" onClick={() => setMenuOpen(false)}>{label}</a>
              ) : (
                <Link key={label} href={href} className="text-[20px] tracking-[0.18em] uppercase text-white/60 hover:text-white transition-colors no-underline" onClick={() => setMenuOpen(false)}>{label}</Link>
              )
            )
          )}
        </nav>
      </div>
    </header>
  );
}
