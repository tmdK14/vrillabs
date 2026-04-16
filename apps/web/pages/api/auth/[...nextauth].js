import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';

// Server-side fetch — uses the real API URL directly (no CORS concern).
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const REQUIRED_AUTH_ENV = [
  'NEXTAUTH_SECRET',
  'USER_API_TOKEN_SECRET',
  'INTERNAL_API_SECRET',
];

for (const key of REQUIRED_AUTH_ENV) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

export const authOptions = {
  providers: [
    CredentialsProvider({
      id:   'email-otp',
      name: 'Email',
      credentials: {
        email: { label: 'Email', type: 'email' },
        otp:   { label: 'Code',  type: 'text'  },
      },
      async authorize(credentials) {
        const { email, otp } = credentials ?? {};
        if (!email || !otp) return null;

        try {
          const res = await fetch(`${API}/auth/otp/verify`, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ email: email.toLowerCase(), otp }),
          });
          if (!res.ok) return null;

          const { email: verifiedEmail } = await res.json();
          return {
            id:    verifiedEmail,
            email: verifiedEmail,
            name:  verifiedEmail.split('@')[0],
          };
        } catch {
          return null;
        }
      },
    }),
  ],

  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 }, // 30 days

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.email      = user.email;
        token.username   = user.name;
        token.authMethod = 'email';
      }
      return token;
    },
    async session({ session, token }) {
      session.user.email      = token.email      ?? session.user.email ?? null;
      session.user.username   = token.username   ?? session.user.name  ?? null;
      session.user.authMethod = token.authMethod ?? 'email';
      return session;
    },
  },

  pages: {
    signIn: '/lab/login',
  },
};

export default NextAuth(authOptions);
