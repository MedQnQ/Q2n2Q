const isLowRamBuild = process.env.QNQ_LOW_RAM_BUILD === '1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_PROD_SERVE === '1' ? '.next-prod' : '.next',
  generateBuildId: async () => 'med-qnq-v39',
  allowedDevOrigins: [
    '**.run.app',
    '*.run.app',
    '**.google.com',
    '*.google.com',
    '**.usercontent.goog',
    '*.usercontent.goog',
    '**.localhost',
    'localhost',
    '127.0.0.1',
  ],
  reactStrictMode: false,
  typescript: {
    ignoreBuildErrors: isLowRamBuild,
  },
  ...(isLowRamBuild
    ? {
        experimental: {
          cpus: 1,
          workerThreads: false,
        },
      }
    : {}),
};

export default nextConfig;
