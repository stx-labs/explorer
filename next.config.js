const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});
const { withSentryConfig } = require('@sentry/nextjs');

const nextConfig = {
  output: 'standalone',
  turbopack: {},
  async headers() {
    return [
      {
        source: '/(.*)?', // Matches all pages
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'Document-Policy',
            value: 'js-profiling',
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/about',
        destination: '/',
        permanent: true,
      },
    ];
  },
  experimental: {
    optimizePackageImports: ['@chakra-ui/react'],
    // the disk fetch cache never evicts and fills the pod volume, keep only the in-memory lru
    isrFlushToDisk: false,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'assets.hiro.so',
      },
    ],
  },
};

const sentryWebpackPluginOptions = {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  hideSourceMaps: true,
  deleteSourceMapsAfterUpload: true,
  disableLogger: true,
  unstable_sentryWebpackPluginOptions: {
    applicationKey: 'stacks-explorer',
  },
  _experimental: {
    turbopackApplicationKey: 'stacks-explorer',
  },
  release: {
    name: process.env.VERCEL_GIT_COMMIT_SHA || process.env.NEXT_PUBLIC_RELEASE_TAG_NAME,
    inject: true,
  },
  setCommits: {
    auto: true,
    ignoreMissing: true,
  },
  deploy: {
    env: process.env.VERCEL_ENV || process.env.NODE_ENV || 'production',
  },
};

// Apply Sentry configuration
module.exports = withSentryConfig(withBundleAnalyzer(nextConfig), sentryWebpackPluginOptions);
