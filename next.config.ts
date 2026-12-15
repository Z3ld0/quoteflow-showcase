import type { NextConfig } from 'next';
const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ['sharp'],
  async headers() {
    return [
      { source: '/:path*', headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }
      ] },
      ...['/app/:path*', '/portal/:path*', '/api/:path*', '/auth/:path*', '/login', '/recovery', '/invitations/:path*'].map(source => ({ source, headers: [
        { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
        { key: 'Vary', value: 'Cookie' }
      ] })),
      { source: '/sw.js', headers: [{key:'Cache-Control', value:'no-cache'}, {key:'Service-Worker-Allowed',value:'/'}] }
    ];
  }
};
export default nextConfig;
