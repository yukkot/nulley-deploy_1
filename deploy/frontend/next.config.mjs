/** @type {import('next').NextConfig} */
const basePath = process.env.BASE_PATH || '';

const nextConfig = {
  output: 'standalone',
  trailingSlash: true,
  // Las cabeceras de seguridad se ponen en nginx (única fuente de verdad);
  // acá solo se quita el X-Powered-By, que delata el framework.
  poweredByHeader: false,
  ...(basePath ? { basePath } : {}),
};

export default nextConfig;
