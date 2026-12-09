import { Column, Entity, Index, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * Tabla de factores de impacto y cuartiles del JCR (Web of Science).
 * Se puebla 1 vez al año (cada junio) vía POST /upload/jcr.
 *
 * La PK es el ISSN normalizado (sin guiones, mayúsculas) para garantizar
 * lookup O(1) y evitar duplicados al re-subir el archivo.
 */
@Entity({ name: 'journal_impact' })
export class JournalImpact {
  @PrimaryColumn({ type: 'varchar', length: 20 })
  issn: string;

  // eISSN, solo si es distinto del ISSN de la PK. El resolver indexa los dos.
  @Column({ type: 'varchar', length: 20, nullable: true })
  eissn: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  journalName: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  publisher: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  jif: string | null;

  @Index()
  @Column({ type: 'varchar', length: 5, nullable: true })
  quartile: string | null;

  @Column({ type: 'int', nullable: true })
  rank: number | null;

  // Índices WoS de la revista separados por ";" en orden fijo
  // (SCIE;SSCI;AHCI;ESCI). Ver wos-edition.util.ts.
  @Column({ type: 'varchar', length: 50, nullable: true })
  editions: string | null;

  // Categorías JCR separadas por "; " (los nombres llevan comas).
  @Column({ type: 'text', nullable: true })
  categories: string | null;

  // Detalle por categoría: [{ category, edition, quartile, jifPercentile }].
  @Column({ type: 'jsonb', nullable: true })
  categoryQuartiles: unknown[] | null;

  @Index()
  @Column({ type: 'int' })
  jcrYear: number;

  @UpdateDateColumn()
  updatedAt: Date;
}
