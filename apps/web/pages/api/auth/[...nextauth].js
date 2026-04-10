import NextAuth from 'next-auth';
import DiscordProvider from 'next-auth/providers/discord';

export const authOptions = {
  providers: [
    DiscordProvider({
      clientId:     process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
    }),
  ],
  session: { strategy: 'jwt' },
  callbacks: {
    async jwt({ token, account, profile }) {
      // Persist Discord user ID and avatar into the JWT
      if (account && profile) {
        token.discordId = profile.id;
        token.avatar    = profile.avatar
          ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png`
          : null;
        token.username  = profile.username;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.discordId = token.discordId;
      session.user.avatar    = token.avatar;
      session.user.username  = token.username;
      return session;
    },
  },
  pages: {
    signIn: '/lab/login',
  },
};

export default NextAuth(authOptions);
