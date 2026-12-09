import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JournalImpact } from './entities/journal-impact.entity';

export interface JcrEntry {
  issn: string;
  journalName: string | null;
  jif: string | null;
  quartile: string | null;
  rank: number | null;
  jcrYear: number;
  /** "SCIE;SSCI" (ver wos-edition.util.ts) o null. */
  editions: string | null;
  /** Categorías separadas por "; " o null. */
  categories: string | null;
}

/**
 * Resuelve el factor de impacto y cuartil JCR (Web of Science) por ISSN.
 * Cachea todo en memoria al arrancar para lookup O(1), y se refresca
 * automáticamente cada vez que se sube un JCR nuevo (reload()).
 */
@Injectable()
export class JcrResolverService implements OnModuleInit {
  private readonly logger = new Logger(JcrResolverService.name);
  private readonly issnIndex = new Map<string, JcrEntry>();
  private isReady = false;

  constructor(
    @InjectRepository(JournalImpact)
    private readonly journalImpactRepository: Repository<JournalImpact>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.reload();
  }

  async reload(): Promise<void> {
    this.issnIndex.clear();
    const rows = await this.journalImpactRepository.find();
    const entries = rows.map((row) => ({
      eissn: row.eissn,
      entry: {
        issn: row.issn,
        journalName: row.journalName,
        jif: row.jif,
        quartile: row.quartile,
        rank: row.rank,
        jcrYear: row.jcrYear,
        editions: row.editions ?? null,
        categories: row.categories ?? null,
      } as JcrEntry,
    }));
    for (const { entry } of entries) this.issnIndex.set(entry.issn, entry);
    // Muchas publicaciones solo traen el eISSN. Se indexa también, sin
    // pisar nunca un ISSN impreso que ya esté en el índice.
    for (const { eissn, entry } of entries) {
      if (eissn && !this.issnIndex.has(eissn)) this.issnIndex.set(eissn, entry);
    }
    this.isReady = true;
    this.logger.log(`JCR Resolver ready — ${this.issnIndex.size} ISSN entries indexed`);
  }

  resolveByIssn(issn: string | null | undefined): JcrEntry | null {
    if (!this.isReady || !issn) return null;
    return this.issnIndex.get(this.normalizeIssn(issn)) ?? null;
  }

  /** Misma normalización que SjrResolverService: sin guiones/espacios, mayúsculas. */
  normalizeIssn(raw: string): string {
    return raw.replace(/[\s-]/g, '').toUpperCase();
  }
}
