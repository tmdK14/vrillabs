import '../styles/globals.css';
import { SessionProvider } from 'next-auth/react';
import { PrivyProvider } from '@privy-io/react-auth';

export default function App({ Component, pageProps: { session, ...pageProps } }) {
  const privyAppId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;

  const content = (
    <SessionProvider session={session}>
      <Component {...pageProps} />
    </SessionProvider>
  );

  if (!privyAppId) return content;

  return (
    <PrivyProvider appId={privyAppId} config={{ loginMethods: ['wallet', 'email', 'google'] }}>
      {content}
    </PrivyProvider>
  );
}
