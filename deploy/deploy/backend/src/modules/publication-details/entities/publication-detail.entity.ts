import {Column,CreateDateColumn,Entity,Index,OneToMany,PrimaryGeneratedColumn,UpdateDateColumn,} from 'typeorm';
import { PublicationAuthorship } from './publication-authorship.entity';

@Entity({ name: 'publication_details' })
export class PublicationDetail {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  journal: string | null;

  @Index()
  @Column({ type: 'varchar', length: 20, nullable: true })
  issn: string | null;

  @Index()
  @Column({ type: 'int' })
  year: number;

  // Fecha de publicación exacta cuando la API la provee (Scopus: prism:coverDate).
  // WOS Starter solo da el año, así que para esas publicaciones queda null.
  @Column({ type: 'date', nullable: true })
  publishedDate: string | null;

  @Column({ type: 'varchar', length: 5, nullable: true })
  quartile: string | null;

  // Cuartil SJR (Scimago, construido sobre Scopus). Es independiente del
  // cuartil JCR de arriba: una revista puede ser Q1 en uno y Q2 en el otro,
  // o tener solo uno de los dos. Guarda el "SJR Best Quartile" del CSV.
  @Column({ type: 'varchar', length: 5, nullable: true })
  sjrQuartile: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  jif: string | null;

  // Año de la edición JCR de la que provienen jif/quartile (cuando vienen de JCR).
  @Column({ type: 'int', nullable: true })
  jcrYear: number | null;

  // Índices WoS de la revista según el JCR, "SCIE;SSCI" (ver
  // jcr-resolver/wos-edition.util.ts). Igual que quartile/jif, se copian
  // del JCR por ISSN y se recalculan al subir un JCR nuevo.
  @Column({ type: 'varchar', length: 50, nullable: true })
  jcrEditions: string | null;

  // Categorías JCR de la revista, separadas por "; ".
  @Column({ type: 'text', nullable: true })
  jcrCategories: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  mainCategory: string | null;

  @Index('UQ_publication_doi', { unique: true, where: '"doi" IS NOT NULL' })
  @Column({ type: 'varchar', length: 200, nullable: true })
  doi: string | null;

  @Column({ type: 'int', default: 0 })
  citedByCount: number;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  sources: Array<{ platform: string; externalPublicationId: string }>;

  @Column({ type: 'text', nullable: true })
  url: string | null;

  // Estado de publicación reportado por la plataforma de origen: por
  // ejemplo "Early Access" (WOS) o "Article in Press" (Scopus)
  @Column({ type: 'varchar', length: 100, nullable: true })
  documentStatus: string | null;

  // ARTICLE | REVIEW | CONFERENCE | BOOK | EDITORIAL | OTHER (ver
  // document-type.util.ts). Sirve para contar aparte los papers de congreso,
  // que no tienen cuartil JCR ni (casi nunca) SJR. null = desconocido.
  @Column({ type: 'varchar', length: 20, nullable: true })
  documentType: string | null;

  // Indica si la publicación fue agregada manualmente por un administrador
  // (en lugar de venir de un sync con WOS/Scopus). Default false.
  @Column({ type: 'boolean', default: false })
  isManual: boolean;

  // Origen de la carga manual: 'form' | 'bibtex' | null (para las automáticas)
  @Column({ type: 'varchar', length: 20, nullable: true })
  manualSource: string | null;

  @OneToMany(() => PublicationAuthorship, (a) => a.publication, {
    cascade: true,
  })
  authorships: PublicationAuthorship[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}