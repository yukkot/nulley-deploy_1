/** @type {import('next').NextConfig} */
const basePath = process.env.BASE_PATH || '';

const nextConfig = {
  output: 'standalone',
  trailingSlash: true,
  ...(basePath ? { basePath } : {}),
};

export default nextConfig;
