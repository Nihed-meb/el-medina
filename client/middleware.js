import { NextResponse } from 'next/server';
import { AI_TRAINERS_RE } from '@/lib/aibots';

const DEV = process.env.NODE_ENV !== 'production';

/**
 * Politique de sécurité du contenu (CSP) avec un « nonce » tiré au hasard à chaque page :
 * seuls les scripts du site (marqués par Next avec ce nonce) et ceux qu'ils chargent eux-mêmes
 * (connexion Google) peuvent s'exécuter. Un script injecté (XSS) est refusé par le navigateur.
 */
function csp(nonce) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://accounts.google.com${DEV ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://accounts.google.com https://oauth2.googleapis.com https://www.googleapis.com",
    'frame-src https://www.openstreetmap.org https://accounts.google.com',
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(DEV ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}

// Adresses sondées en masse par les robots d'attaque (WordPress, fichiers secrets, PHP…) : ce site n'en a
// aucune. Réponse vide immédiate, sans rendre de page : ces rafales ne coûtent presque rien.
const PROBE = /\.(php\d?|aspx?|jsp|cgi|env|ini|bak|sql|git|svn|htaccess|ds_store|yml|yaml|config)$|^\/(wp-|wordpress|xmlrpc|phpmyadmin|pma|cgi-bin|\.git|\.env|\.aws|\.ssh|vendor\/|admin\.php|boaform|actuator|server-status|owa\/|ecp\/|autodiscover)/i;
const BAD_AGENTS = /sqlmap|nikto|nmap|masscan|zgrab|acunetix|nessus|openvas|wpscan|dirbuster|gobuster|ffuf|nuclei|hydra|havij|whatweb|metasploit|loic|hoic|slowloris|goldeneye/i;

export function middleware(req) {
  const { pathname, search } = req.nextUrl;
  const ua = req.headers.get('user-agent') || '';
  // Robots d'IA qui copient les sites : refusés même s'ils ignorent robots.txt.
  if (AI_TRAINERS_RE.test(ua)) return new NextResponse('Accès refusé aux robots d’IA.', { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  if (PROBE.test(pathname) || BAD_AGENTS.test(ua) || req.url.length > 2048) {
    return new NextResponse(null, { status: PROBE.test(pathname) ? 404 : 403, headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' } });
  }

  // Protège /admin : sans cookie de session admin, redirection vers la page de connexion.
  // La validité du jeton (signature, expiration, rôle) est vérifiée par l'API à chaque requête.
  if ((pathname === '/admin' || pathname.startsWith('/admin/')) && pathname !== '/admin/connexion' && !req.cookies.get('em_admin')?.value) {
    const url = req.nextUrl.clone();
    url.pathname = '/admin/connexion';
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  const nonce = btoa(crypto.randomUUID());
  const policy = csp(nonce);
  // Next lit le nonce dans l'en-tête CSP de la requête et l'ajoute à ses propres scripts.
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  // L'espace admin est en français : toujours écrit de gauche à droite, même si le site est en arabe.
  headers.set('x-admin', pathname === '/admin' || pathname.startsWith('/admin/') ? '1' : '0');
  headers.set('Content-Security-Policy', policy);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('Content-Security-Policy', policy);
  return res;
}

export const config = {
  matcher: [
    // Toutes les pages, sauf les fichiers statiques, les images, l'API et les fichiers générés.
    { source: '/((?!api|uploads|_next/static|_next/image|images|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest).*)', missing: [{ type: 'header', key: 'next-router-prefetch' }, { type: 'header', key: 'purpose', value: 'prefetch' }] },
  ],
};
