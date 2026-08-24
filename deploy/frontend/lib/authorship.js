// Lectura unificada de "¿este investigador firmó como primer autor?".
//
// Hay dos campos en juego y no son intercambiables:
//   authorPosition — la posición exacta (1, 2, 3...). Solo la reporta WOS.
//   isFirstAuthor  — solo si es primero o no. Es lo único que Scopus permite
//                    saber con el nivel de acceso del proyecto, así que se
//                    guarda aparte en vez de inventar un authorPosition.
//
// El fallback a authorPosition importa: las autorías que ya estaban en la base
// antes de agregar isFirstAuthor lo tienen en null, y se siguen leyendo bien
// sin necesidad de re-sincronizar.

export function authorshipPlatform(authorship) {
  return (
    authorship?.discoveredVia ||
    authorship?.profile?.platform?.code ||
    ''
  ).toUpperCase();
}

/** true | false | null (null = ninguna plataforma lo reportó). */
export function isFirstAuthorFlag(authorship) {
  if (!authorship) return null;
  if (typeof authorship.isFirstAuthor === 'boolean') return authorship.isFirstAuthor;
  if (typeof authorship.authorPosition === 'number') return authorship.authorPosition === 1;
  return null;
}

/**
 * Recorre las autorías y devuelve el primer veredicto conocido.
 * Con `platformCode` mira solo las de esa plataforma; sin él, cualquiera.
 */
export function firstAuthorFrom(authorships, platformCode = null) {
  for (const a of authorships || []) {
    if (platformCode && authorshipPlatform(a) !== platformCode) continue;
    const flag = isFirstAuthorFlag(a);
    if (flag !== null) return flag;
  }
  return null;
}

/** Las autorías de un investigador concreto dentro de una publicación. */
export function ownAuthorships(publication, researcherId) {
  return (publication?.authorships || []).filter(
    (a) => a.profile?.researcher?.id === researcherId,
  );
}

/** Etiqueta para las planillas de Excel. */
export function firstAuthorLabel(flag) {
  return flag === true ? 'Yes' : flag === false ? 'No' : 'Unknown';
}
