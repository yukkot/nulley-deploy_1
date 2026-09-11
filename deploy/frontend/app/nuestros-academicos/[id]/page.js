import Link from 'next/link';
import { notFound } from 'next/navigation';
import { fetchAPI } from '@/lib/fetch-api';
import mockData from '@/lib/mock-academics.json';
import ResearcherProfile from '@/components/researcher-profile';

export const metadata = {
  title: 'Researcher Detail | Nulley',
};

export const dynamic = 'force-dynamic'; 

// Builds the AUTHOR profile URL on each platform (not a publication's).
function authorProfileUrl(code, externalId, urlTemplate) {
  if (!externalId) return null;
  if (urlTemplate) return urlTemplate.replace('{id}', externalId);
  switch (code) {
    case 'WOS':
      return `https://www.webofscience.com/wos/author/record/${externalId}`;
    case 'SCOPUS':
      return `https://www.scopus.com/authid/detail.uri?authorId=${externalId}`;
    case 'ORCID':
      return `https://orcid.org/${externalId}`;
    case 'GSCHOLAR':
      return `https://scholar.google.com/citations?user=${externalId}`;
    default:
      return null;
  }
}

// Computes the institutional average (publications, citations, %Q1) for comparison.
async function computeGlobalAverage() {
  try {
    const all = await fetchAPI('/publication-details');
    const researchers = await fetchAPI('/researchers');
    if (!Array.isArray(all) || !Array.isArray(researchers) || researchers.length === 0) {
      return null;
    }

    const byResearcher = new Map();
    const seenPerResearcher = new Map();

    for (const pub of all) {
      for (const a of pub.authorships || []) {
        const rid = a.profile?.researcher?.id;
        if (!rid) continue;
        if (!byResearcher.has(rid)) { byResearcher.set(rid, []); seenPerResearcher.set(rid, new Set()); }
        const seen = seenPerResearcher.get(rid);
        const key = pub.id || pub.doi || pub.title;
        if (seen.has(key)) continue;
        seen.add(key);
        byResearcher.get(rid).push(pub);
      }
    }

    let sumPubs = 0, sumCitations = 0, sumQ1Pct = 0, sumSjrQ1Pct = 0, counted = 0;
    for (const pubs of byResearcher.values()) {
      const total = pubs.length;
      if (total === 0) continue;
      const citations = pubs.reduce((s, p) => s + (p.citedByCount || 0), 0);
      // Los dos rankings por separado, nunca mezclados en un solo %Q1.
      const q1 = pubs.filter((p) => p.quartile === 'Q1').length;
      const sjrQ1 = pubs.filter((p) => p.sjrQuartile === 'Q1').length;
      sumPubs += total;
      sumCitations += citations;
      sumQ1Pct += (q1 / total) * 100;
      sumSjrQ1Pct += (sjrQ1 / total) * 100;
      counted += 1;
    }

    if (counted === 0) return null;
    return {
      avgPubs: sumPubs / counted,
      avgCitations: sumCitations / counted,
      q1Pct: Math.round(sumQ1Pct / counted),
      sjrQ1Pct: Math.round(sumSjrQ1Pct / counted),
    };
  } catch {
    return null;
  }
}

export default async function ResearcherDetailPage({ params }) {
  const result = await fetchAPI(`/researchers/${params.id}`);
  const isMock = !result;
  const researcher = result || mockData.researchers.find((r) => r.id === params.id) || null;

  if (!researcher) notFound();

  const fullName = `${researcher.firstName} ${researcher.lastName}`.trim();
  const profiles = researcher.profiles || [];
  const globalAverage = isMock ? null : await computeGlobalAverage();

  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Researcher profile</p>
            <h1>{fullName || 'Unnamed'}</h1>
            {profiles.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                {profiles.map((p) => {
                  const code = (p.platform?.code || '').toUpperCase();
                  const name = p.platform?.name || code || 'Profile';
                  const url = authorProfileUrl(code, p.externalId, p.platform?.urlTemplate);
                  const label = `View profile on ${name} →`;
                  const pillStyle = {
                    fontSize: '0.8rem', padding: '5px 12px', borderRadius: '999px',
                    border: '1px solid var(--border)', backgroundColor: 'var(--surface-panel)',
                    color: 'var(--text)', textDecoration: 'none', display: 'inline-block',
                  };
                  return url ? (
                    <a key={p.id} href={url} target="_blank" rel="noopener noreferrer" style={pillStyle}>
                      {label}
                    </a>
                  ) : (
                    <span key={p.id} style={{ ...pillStyle, color: 'var(--muted)' }}>{name}</span>
                  );
                })}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.4rem' }}>
            {isMock && (
              <p style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>⚠️ Local data</p>
            )}
            <Link className="nav-link" href="/nuestros-academicos">Back to the list</Link>
          </div>
        </div>

        {isMock ? (
          <p style={{ color: 'var(--muted)' }}>
            No server connection; the enriched profile requires live data.
          </p>
        ) : (
          <ResearcherProfile
            researcherId={researcher.id}
            fullName={fullName}
            profiles={profiles}
            globalAverage={globalAverage}
          />
        )}
      </section>
    </section>
  );
}