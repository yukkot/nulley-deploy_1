import { BadRequestException } from '@nestjs/common';
import { hasCountedEdition } from '../jcr-resolver/wos-edition.util';

/**
 * Filtro de publicaciones por plataforma de origen.
 *
 * El valor de cada entrada es el fragmento jsonb que se compara contra la
 * columna `sources` con el operador de contención `@>`. Una publicación que
 * llegó por las dos plataformas tiene las dos en `sources`, así que aparece
 * en ambas vistas — que es lo correcto: está indexada en las dos.
 *
 * Para WOS no basta con este filtro: ver countsOnPlatform.
 *
 * MANUAL queda fuera a propósito: las publicaciones cargadas a mano no vienen
 * de ninguna plataforma, así que solo se ven en la vista ALL.
 */
export const PLATFORM_SOURCE_FILTERS: Record<string, string> = {
  WOS: '[{"platform":"WOS"}]',
  SCOPUS: '[{"platform":"SCOPUS"}]',
};

/** Valor que pide explícitamente "sin filtrar". */
export const ALL_PLATFORMS = 'ALL';

/**
 * Valida el parámetro `platform` de la query y devuelve su código ('WOS' o
 * 'SCOPUS'), o null cuando no hay que filtrar (parámetro ausente o 'ALL').
 *
 * Un valor desconocido es un 400 y no un "devuelvo todo": si el frontend
 * manda `platform=WoS` por un typo, el gráfico mostraría los totales de
 * siempre bajo una etiqueta que promete otra cosa.
 */
export function resolvePlatform(platform?: string | null): string | null {
  if (!platform) return null;
  const key = platform.trim().toUpperCase();
  if (key === ALL_PLATFORMS) return null;

  if (!PLATFORM_SOURCE_FILTERS[key]) {
    throw new BadRequestException(
      `Unknown platform "${platform}". Expected ${ALL_PLATFORMS} or one of: ` +
        `${Object.keys(PLATFORM_SOURCE_FILTERS).join(', ')}.`,
    );
  }
  return key;
}

/**
 * Si la publicación suma en los conteos y gráficos de esa plataforma.
 *
 * En Scopus basta con estar indexada. En WOS la revista tiene que estar
 * además en SCIE o SSCI. Lo que solo está en AHCI o ESCI, los proceedings y
 * las revistas sin índice conocido se siguen listando, pero no suman.
 *
 * Es la misma regla que frontend/lib/platform-count.js.
 */
export function countsOnPlatform(
  pub: { sources?: Array<{ platform?: string }>; jcrEditions?: string | null },
  platform: string,
): boolean {
  const indexed = (pub.sources ?? []).some(
    (s) => (s.platform ?? '').toUpperCase() === platform,
  );
  return indexed && (platform !== 'WOS' || hasCountedEdition(pub.jcrEditions));
}
