import {Column,CreateDateColumn,Entity,JoinColumn,ManyToOne,PrimaryGeneratedColumn,Unique,} from 'typeorm';
import { PublicationDetail } from './publication-detail.entity';
import { ResearcherProfile } from '../../researcher-profiles/entities/researcher-profile.entity';

@Entity({ name: 'publication_authorships' })
@Unique('UQ_publication_profile', ['publication', 'profile'])
export class PublicationAuthorship {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => PublicationDetail, (pub) => pub.authorships, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'publication_id' })
  publication: PublicationDetail;

  @ManyToOne(() => ResearcherProfile, { onDelete: 'CASCADE', eager: false })
  @JoinColumn({ name: 'profile_id' })
  profile: ResearcherProfile;

  @Column({ type: 'varchar', length: 50 })
  discoveredVia: string;

  // Posicion EXACTA del investigador en la lista de autores. La reportan WOS
  // y el admin en las publicaciones manuales; Scopus, Crossref y OpenAlex
  // solo dicen si es primer autor o no, asi que ahi queda null (ver
  // isFirstAuthor).
  @Column({ type: 'int', nullable: true })
  authorPosition: number | null;

  // Si el investigador firma o no como primer autor. Existe aparte de
  // authorPosition porque Scopus, con el nivel de acceso que tiene el
  // proyecto, solo permite saber QUIEN es el primer autor (coredata.dc:creator)
  // pero no en que posicion esta el resto. Guardar un 2 ahi seria inventar un
  // dato. null = ninguna plataforma lo reporto todavia.
  @Column({ type: 'boolean', nullable: true })
  isFirstAuthor: boolean | null;

  // Quien fijo isFirstAuthor / authorPosition (ver first-author-source.ts).
  // null mientras no haya veredicto.
  @Column({ type: 'varchar', length: 20, nullable: true })
  firstAuthorSource: string | null;

  // Por que el enriquecimiento (Crossref / OpenAlex) no pudo resolver esta
  // autoria la ultima vez que la intento: NO_DOI, NOT_FOUND, NO_AUTHORS,
  // NO_NAME_MATCH, AMBIGUOUS o NETWORK_ERROR. null si no se intento o si se
  // resolvio.
  @Column({ type: 'varchar', length: 30, nullable: true })
  enrichmentReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  enrichmentCheckedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;
}