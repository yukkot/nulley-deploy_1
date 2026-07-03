import PublicationsPage from '@/components/publications-page';
import { fetchAPI } from '@/lib/fetch-api';
import { siteData } from '@/lib/site-data';

export const metadata = { title: 'Publications | Nulley' };

const TONES = ['indigo', 'sky', 'rose', 'emerald', 'violet', 'amber'];

const PLATFORM_LABELS = {
  WOS:    'Ver en Web of Science →',
  SCOPUS: 'Ver en Scopus →',
  ORCID:  'Ver en ORCID →',
};

function getPlatformUrl(pub) {
  const source = pub.sources?.[0];
  const platform = (source?.platform || pub.authorships?.[0]?.discoveredVia || '').toUpperCase();
  const extId = source?.externalPublicationId;

  if (platform === 'WOS' && extId) {
    return `https://www.webofscience.com/wos/woscc/full-record/${extId}`;
  }
  if (platform === 'SCOPUS' && extId) {
    return `https://www.scopus.com/record/display.uri?eid=${extId}&origin=resultslist`;
  }
  if (platform === 'ORCID' && extId) {
    return `https://orcid.org/${extId}`;
  }
  if (pub.doi) return `https://doi.org/${pub.doi}`;
  return null;
}

function mapPublicationToCard(pub, index) {
  // OJO: antes solo se miraba authorships[0] para decidir el "owner", lo
  // que dejaba fuera a los investigadores que aparecen como coautores
  // (no como primer autor) en una publicación. Eso causaba que el feed
  // principal mostrara menos publicaciones por investigador que su
  // conteo real (visible en /nuestros-academicos, que sí recorre todos
  // los authorships). Ahora:
  //   - `owner`   -> primer autor conocido, solo para mostrar en la tarjeta.
  //   - `owners`  -> TODOS los investigadores autores, usado para filtrar
  //                  y así igualar el conteo con la página de académicos.
  const authorResearchers = (pub.authorships || [])
    .map((a) => a.profile?.researcher)
    .filter(Boolean);

  const primaryResearcher = authorResearchers[0] || null;
  const owner = primaryResearcher
    ? `${primaryResearcher.firstName} ${primaryResearcher.lastName}`.trim()
    : 'Unknown';

  const owners = Array.from(
    new Set(
      authorResearchers.map((r) => `${r.firstName} ${r.lastName}`.trim()).filter(Boolean),
    ),
  );
  if (owners.length === 0) owners.push('Unknown');

  const area = primaryResearcher?.area?.name || null;

  const year = pub.year || null;
  // Fecha real solo si la API la entregó (Scopus). WOS no la trae → null.
  const publishedDate = pub.publishedDate || null;
  const summary = pub.journal || 'Academic publication';

  const platform = (
    pub.sources?.[0]?.platform ||
    pub.authorships?.[0]?.discoveredVia ||
    ''
  ).toUpperCase();

  return {
    title: pub.title || 'Untitled publication',
    owner,                        // <-- para mostrar en la tarjeta (primer autor)
    owners,                       // <-- para filtrar (todos los autores)
    area,                         // <-- nuevo: área para el filtro
    publishedDate,
    year,                         // <-- nuevo: año para el filtro
    badge: platform,
    platform,                     // <-- nuevo: plataforma para el filtro
    summary,
    stat: pub.citedByCount > 0 ? `${pub.citedByCount} cites` : '',
    tone: TONES[index % TONES.length],
    paperUrl: getPlatformUrl(pub),
    paperLabel: PLATFORM_LABELS[platform] || 'Ver paper →',
    quartile: pub.quartile || null,
    jif: pub.jif || null,
  };
}

export default async function HomePage() {
  const result = await fetchAPI('/publication-details');
  const isMock = !result || !Array.isArray(result) || result.length === 0;
  const publications = isMock
    ? siteData.publications
    : result.map(mapPublicationToCard);

  return <PublicationsPage publications={publications} isMock={isMock} />;
}