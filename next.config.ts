import type { NextConfig } from 'next';
// Model/audio URLs carry no content hash, so: one week, then revalidate with the ETag (a 304, no re-download).
// ponytail: no `immutable` because the paths are not hashed; add ?v=<build id> to the URLs and switch to immutable when a CDN sits in front.
const longCache = [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }];
const config: NextConfig = {
  reactStrictMode: true, devIndicators: false, typedRoutes: false,
  async headers() { return ['/models/:path*', '/audio/:path*', '/stages/:path*', '/portraits/:path*'].map(source => ({ source, headers: longCache })); },
};
export default config;
