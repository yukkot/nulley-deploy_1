/** @type {import('next').NextConfig} */
const basePath = process.env.BASE_PATH || '';

const nextConfig = {
  output: 'standalone',
  ...(basePath ? { basePath } : {}),
};

export default nextConfig;