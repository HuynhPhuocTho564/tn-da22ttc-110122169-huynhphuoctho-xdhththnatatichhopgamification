/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable standalone output for Docker
  output: 'standalone',
  turbopack: {
    root: import.meta.dirname,
  },
  devIndicators: false,
};

export default nextConfig;
