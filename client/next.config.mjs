const API_URL = process.env.API_URL || 'http://localhost:4000';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Dossier de build séparable (permet un build de vérification sans gêner « next dev »).
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  // En-têtes de sécurité sur toutes les réponses (la CSP, propre à chaque page, est posée par middleware.js).
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()' },
        // « allow-popups » : la fenêtre de connexion Google doit pouvoir répondre au site.
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
        { key: 'X-DNS-Prefetch-Control', value: 'on' },
        // Réserve d'exploitation des textes et données (TDMRep, directive européenne) : refus de l'usage pour entraîner des IA.
        { key: 'tdm-reservation', value: '1' },
        { key: 'X-Robots-Tag', value: 'noai, noimageai' },
      ],
    }];
  },
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${API_URL}/api/:path*` },
      { source: '/uploads/:path*', destination: `${API_URL}/uploads/:path*` },
    ];
  },
};

export default nextConfig;
