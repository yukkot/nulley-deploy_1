/**
 * Normalización y validación de ORCID iD.
 *
 * El externalId de un perfil ORCID termina siendo un enlace público en la
 * ficha del investigador (https://orcid.org/<iD>), así que conviene guardarlo
 * ya canonizado y descartar los que no pueden existir.
 */

/** 16 dígitos en 4 grupos; el último carácter puede ser X (dígito 10). */
const ORCID_PATTERN = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;

/**
 * Acepta lo que un admin pega en la práctica — la URL completa, con o sin
 * protocolo, o los 16 dígitos sin guiones — y devuelve la forma canónica
 * `0000-0002-1825-0097`. Devuelve null si no tiene la forma de un ORCID iD.
 */
export function normalizeOrcidId(raw: string): string | null {
  if (!raw) return null;

  let value = raw.trim().toUpperCase();

  // Quita el prefijo de URL en sus variantes habituales.
  value = value.replace(/^HTTPS?:\/\//, '').replace(/^WWW\./, '');
  value = value.replace(/^(SANDBOX\.)?ORCID\.ORG\//, '');
  value = value.replace(/\/+$/, '');

  // Sin guiones: los reinserta cada 4 caracteres.
  const bare = value.replace(/-/g, '');
  if (/^\d{15}[\dX]$/.test(bare)) {
    value = bare.replace(/(.{4})(?=.)/g, '$1-');
  }

  return ORCID_PATTERN.test(value) ? value : null;
}

/**
 * Dígito verificador MOD 11-2, según la especificación de ORCID.
 * Un iD con el formato correcto pero mal tipeado casi siempre falla acá.
 */
export function hasValidOrcidChecksum(normalizedId: string): boolean {
  if (!ORCID_PATTERN.test(normalizedId)) return false;

  const digits = normalizedId.replace(/-/g, '');
  let total = 0;
  for (const digit of digits.slice(0, 15)) {
    total = (total + Number(digit)) * 2;
  }
  const remainder = total % 11;
  const expected = (12 - remainder) % 11;
  const expectedChar = expected === 10 ? 'X' : String(expected);

  return digits[15] === expectedChar;
}
