import { NextResponse } from 'next/server';

// Protège /admin : sans cookie de session admin, redirection vers la page de connexion.
// La validité du jeton (signature, expiration, rôle) est vérifiée par l'API à chaque requête.
export function middleware(req) {
  const { pathname, search } = req.nextUrl;
  if (pathname === '/admin/connexion') return NextResponse.next();
  if (!req.cookies.get('em_admin')?.value) {
    const url = req.nextUrl.clone();
    url.pathname = '/admin/connexion';
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin', '/admin/:path*'] };
