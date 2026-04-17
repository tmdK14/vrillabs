import '../styles/globals.css';
import { SessionProvider } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';

export default function App({ Component, pageProps: { session, ...pageProps } }) {
  const router = useRouter();
  const [opacity, setOpacity] = useState(1);

  useEffect(() => {
    function onStart(url) {
      // Force a hard reload when navigating to /lab so the page always
      // loads fresh (session, bloodwork banner, patient context).
      // Throw to cancel the SPA transition; window.location takes over.
      if ((url === '/lab' || url.startsWith('/lab?')) && router.pathname !== '/lab') {
        window.location.href = url;
        throw 'hard-reload-to-lab';
      }
      setOpacity(0);
    }
    function onDone()  { setOpacity(1); }

    router.events.on('routeChangeStart',    onStart);
    router.events.on('routeChangeComplete', onDone);
    router.events.on('routeChangeError',    onDone);

    return () => {
      router.events.off('routeChangeStart',    onStart);
      router.events.off('routeChangeComplete', onDone);
      router.events.off('routeChangeError',    onDone);
    };
  }, [router]);

  return (
    <SessionProvider session={session}>
      <div
        style={{
          opacity,
          transition: opacity === 0
            ? 'opacity 0.22s ease-out'
            : 'opacity 0.38s ease-in',
        }}
      >
        <Component {...pageProps} />
      </div>
    </SessionProvider>
  );
}
