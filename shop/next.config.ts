import type { NextConfig } from 'next'

// Where the NestJS backend runs. The browser never calls it directly: it calls
// /api on this site, and Next.js forwards the request (like Vite's proxy did).
// Same origin means the session and cart cookies just work.
const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:3000'

const nextConfig: NextConfig = {
  // The current Next.js rendering model (see node_modules/next/dist/docs):
  // pages are prerendered where possible, and data loaded per request
  // streams in behind <Suspense>
  cacheComponents: true,
  partialPrefetching: true,

  // Don't let `next dev` write an AGENTS.md file with notes for AI coding
  // tools, or pause in the terminal with upgrade prompts. Next.js is updated
  // like any other package (npm).
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },

  rewrites() {
    return [
      { source: '/api/:path*', destination: `${BACKEND_URL}/api/:path*` },
      // Product images are files served by the backend
      { source: '/images/:path*', destination: `${BACKEND_URL}/images/:path*` },
    ]
  },
}

export default nextConfig
