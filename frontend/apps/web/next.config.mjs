import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingRoot: path.resolve(appRoot, '../../..'),
  async rewrites() {
    return {
      afterFiles: ['credentials', 'verification', 'issuers'].map((area) => ({
        source: '/portal/' + area + '/:detailId',
        destination: '/portal/' + area + '/detail',
      })),
    };
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
};

export default nextConfig;
