
export interface YearlyPublicationPoint {
  year: number;
  count: number;
}

export interface ResearcherYearlySeries {
  researcherId: string;
  fullName: string;
  points: YearlyPublicationPoint[];
}



export interface QuartileDistribution {
  Q1: number;
  Q2: number;
  Q3: number;
  Q4: number;
  /** Papers de congreso sin cuartil (ni el JCR ni Scimago los rankean). */
  conference: number;
  /** Lo demás sin cuartil: revistas fuera del ranking o tipo desconocido. */
  none: number;
}

export interface CounterfactualImpact {
  researcherId: string;
  fullName: string;
  totalPublications: number;
  publicationsExclusiveToHim: number;
  publicationsCoAuthoredWithOtherUcn: number;
  citationsLost: number;
  /** Cuartil JCR (Web of Science). */
  quartileDistributionLost: QuartileDistribution;
  /** Cuartil SJR (Scimago, sobre Scopus). Independiente del anterior. */
  sjrQuartileDistributionLost: QuartileDistribution;
  yearlyImpactLost: Array<{
    year: number;
    publications: number;
    citations: number;
  }>;
  collaboratorsAffected: Array<{
    researcherId: string;
    fullName: string;
    sharedPapers: number;
  }>;
}
