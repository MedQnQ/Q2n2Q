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
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
