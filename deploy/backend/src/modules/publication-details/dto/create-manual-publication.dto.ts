// DTO para crear una publicación manual (formulario o BibTeX).
// No usa class-validator para evitar añadir dependencia nueva;
// la validación se hace en el servicio.

export interface ManualAuthorInput {
  /** UUID del researcher en el sistema */
  researcherId: string;
  /** 1 = primer autor. null = no especificado */
  authorPosition: number | null;
}

export interface CreateManualPublicationDto {
  title: string;
  journal?: string | null;
  issn?: string | null;
  year: number;
  publishedDate?: string | null;
  doi?: string | null;
  citedByCount?: number;
  url?: string | null;
  quartile?: string | null;
  jif?: string | null;
  /** 'form' | 'bibtex' */
  manualSource: 'form' | 'bibtex';
  /** Investigadores UCN asociados a esta publicación */
  authors: ManualAuthorInput[];
}

export interface UpdateManualPublicationDto {
  title?: string;
  journal?: string | null;
  issn?: string | null;
  year?: number;
  publishedDate?: string | null;
  doi?: string | null;
  citedByCount?: number;
  url?: string | null;
  quartile?: string | null;
  jif?: string | null;
}