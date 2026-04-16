import '../styles/globals.css';
import { SessionProvider } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';

export default function App({ Component, pageProps: { session, ...pageProps } }) {
  const router = useRouter();
  const [opacity, setOpacity] = useState(1);

  useEffect(() => {
    function onStart() { setOpacity(0); }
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
