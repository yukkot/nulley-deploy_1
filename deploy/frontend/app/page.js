import PublicationsPage from '@/components/publications-page';
import { fetchAPI } from '@/lib/fetch-api';
import { siteData } from '@/lib/site-data';
import { wosIndexProps } from '@/components/wos-index-pills';

export const metadata = { title: 'Publications | Investigación-EIC' };

const TONES = ['indigo', 'sky', 'rose', 'emerald', 'violet', 'amber'];

const PLATFORM_LABELS = {
  WOS:    'View on Web of Science →',
  SCOPUS: 'View on Scopus →',
  ORCID:  'View on ORCID →',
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
  const publishedDate = pub.publishedDate || null;
  const summary = pub.journal || 'Academic publication';

  const platform = (
    pub.sources?.[0]?.platform ||
    pub.authorships?.[0]?.discoveredVia ||
    ''
  ).toUpperCase();

  return {
    title: pub.title || 'Untitled publication',
    owner,                 
    owners,                  
    area,                     
    publishedDate,
    year,                        
    badge: platform,
    platform,                    
    summary,
    stat: pub.citedByCount > 0 ? `${pub.citedByCount} cites` : '',
    tone: TONES[index % TONES.length],
    paperUrl: getPlatformUrl(pub),
    paperLabel: PLATFORM_LABELS[platform] || 'View paper →',
    quartile: pub.quartile || null,
    sjrQuartile: pub.sjrQuartile || null,
    jif: pub.jif || null,
    ...wosIndexProps(pub),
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