import NextAuth from 'next-auth';
import DiscordProvider     from 'next-auth/providers/discord';
import CredentialsProvider from 'next-auth/providers/credentials';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const REQUIRED_AUTH_ENV = [
  'NEXTAUTH_SECRET',
  'DISCORD_CLIENT_ID',
  'DISCORD_CLIENT_SECRET',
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
    DiscordProvider({
      clientId:     process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
    }),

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
    async jwt({ token, account, profile, user }) {
      // Discord login
      if (account?.provider === 'discord' && profile) {
        token.discordId   = profile.id;
        token.avatar      = profile.avatar
          ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png`
          : null;
        token.username    = profile.username;
        token.authMethod  = 'discord';
      }
      // Email OTP login
      if (account?.provider === 'email-otp' && user) {
        token.discordId   = null;
        token.avatar      = null;
        token.username    = user.name;
        token.email       = user.email;
        token.authMethod  = 'email';
      }
      return token;
    },
    async session({ session, token }) {
      session.user.discordId  = token.discordId  ?? null;
      session.user.avatar     = token.avatar     ?? null;
      session.user.username   = token.username   ?? session.user.name ?? null;
      session.user.email      = token.email      ?? session.user.email ?? null;
      session.user.authMethod = token.authMethod ?? 'discord';
      return session;
    },
  },

  pages: {
    signIn: '/lab/login',
  },
};

export default NextAuth(authOptions);
