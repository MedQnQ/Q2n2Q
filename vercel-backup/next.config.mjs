/** @type {import('next').NextConfig} */
const nextConfig = {
  generateBuildId: async () => 'med-qnq-backup-v39',
  reactStrictMode: false,
  typescript: {
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
