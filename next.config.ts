import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    const noindexPrefixes = ['api', 'job', 'jobs', 'result', 'results', 'download', 'downloads', 'admin', 'internal', 'test', '__test'].map(prefix => ({
      source: `/${prefix}/:path*`,
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }],
    }));

    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
      ...noindexPrefixes,
    ];
  },
};

export default nextConfig;
