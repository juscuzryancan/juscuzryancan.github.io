/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    webpackBuildWorker: true,
    parallelServerBuildTraces: true,
    parallelServerCompiles: true,
  },
}

// The text version is plain files, which GitHub Pages serves by folder and without `.html`. The dev
// server needs telling to do the same with the copy `npm run text` leaves in public/text/.
const { output, ...rest } = nextConfig
const devConfig = {
  ...rest,
  skipTrailingSlashRedirect: true, // its links are relative, so /text/ must keep its slash
  // By name, because a browser may remember being sent from /text/ to /text, where the page's
  // relative links would miss.
  redirects: async () => [{ source: '/text', destination: '/text/index.html', permanent: false }],
  rewrites: async () => [
    { source: '/text/blog/', destination: '/text/blog/index.html' },
    { source: '/text/:path([^.]+)', destination: '/text/:path.html' },
  ],
}

export default (phase) => (phase === 'phase-development-server' ? devConfig : nextConfig)
