import { getToken } from 'next-auth/jwt';
import { NextResponse } from 'next/server';

export async function middleware(req) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  const { pathname } = req.nextUrl;

  // Allow the login page and NextAuth API routes through
  if (pathname === '/lab/login' || pathname.startsWith('/api/auth')) {
    return NextResponse.next();
  }

  // Protect all /lab/* routes
  if (pathname.startsWith('/lab') && !token) {
    const loginUrl = new URL('/lab/login', req.url);
    loginUrl.searchParams.set('callbackUrl', req.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/lab/:path*'],
};
