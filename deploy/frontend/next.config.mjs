/** @type {import('next').NextConfig} */
const basePath = process.env.BASE_PATH || '';

const ADMIN_REDIRECTS = [
  ['/admin/manage-researchers', '/admin/researchers'],
  ['/admin/create-researcher', '/admin/researchers'],
  ['/admin/delete-researcher', '/admin/researchers'],
  ['/admin/manage-researcher-profiles', '/admin/researchers'],
  ['/admin/edit-researcher-area', '/admin/researchers?tab=areas'],
  ['/admin/upload-excel', '/admin/data'],
  ['/admin/upload-jcr', '/admin/data?tab=jcr'],
  ['/admin/imports', '/admin/data?tab=history'],
  ['/admin/sync-platforms', '/admin/sync'],
  ['/admin/enrich-author-position', '/admin/sync?tab=authors'],
  ['/admin/add-publication', '/admin/publications'],
  ['/admin/manage-publications', '/admin/publications?tab=manage'],
];

const nextConfig = {
  output: 'standalone',
  trailingSlash: true,
  // Las cabeceras de seguridad se ponen en nginx (única fuente de verdad);
  // acá solo se quita el X-Powered-By, que delata el framework.
  poweredByHeader: false,
  ...(basePath ? { basePath } : {}),
  // Rutas viejas del admin, ahora agrupadas en pestañas. Next antepone el
  // basePath al origen y al destino.
  async redirects() {
    return ADMIN_REDIRECTS.map(([source, destination]) => ({ source, destination, permanent: false }));
  },
};

export default nextConfig;
