import { BadRequestException } from '@nestjs/common';

/**
 * Filtro de publicaciones por plataforma de origen.
 *
 * El valor de cada entrada es el fragmento jsonb que se compara contra la
 * columna `sources` con el operador de contención `@>`. Una publicación que
 * llegó por las dos plataformas tiene las dos en `sources`, así que aparece
 * en ambas vistas — que es lo correcto: está indexada en las dos.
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
 * Traduce el parámetro `platform` de la query al fragmento jsonb que espera
 * `@>`. Devuelve null cuando no hay que filtrar (parámetro ausente o 'ALL').
 *
 * Un valor desconocido es un 400 y no un "devuelvo todo": si el frontend
 * manda `platform=WoS` por un typo, el gráfico mostraría los totales de
 * siempre bajo una etiqueta que promete otra cosa.
 */
export function resolvePlatformFilter(platform?: string | null): string | null {
  if (!platform) return null;
  const key = platform.trim().toUpperCase();
  if (key === ALL_PLATFORMS) return null;

  const filter = PLATFORM_SOURCE_FILTERS[key];
  if (!filter) {
    throw new BadRequestException(
      `Unknown platform "${platform}". Expected ${ALL_PLATFORMS} or one of: ` +
        `${Object.keys(PLATFORM_SOURCE_FILTERS).join(', ')}.`,
    );
  }
  return filter;
}
