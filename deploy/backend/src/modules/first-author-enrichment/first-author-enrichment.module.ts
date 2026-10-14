import { Module, forwardRef } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PublicationAuthorship } from '../publication-details/entities/publication-authorship.entity';
import { ResearcherProfile } from '../researcher-profiles/entities/researcher-profile.entity';
import { ScopusFetcherModule } from '../scopus-fetcher/scopus-fetcher.module';
import { FirstAuthorEnrichmentService } from './first-author-enrichment.service';
import { FirstAuthorEnrichmentController } from './first-author-enrichment.controller';

// forwardRef: ScopusFetcherModule → PublicationDetailsModule → este módulo
// (rebuild-from-snapshots encadena el enriquecimiento).
@Module({
  imports: [
    HttpModule,
    TypeOrmModule.forFeature([PublicationAuthorship, ResearcherProfile]),
    forwardRef(() => ScopusFetcherModule),
  ],
  controllers: [FirstAuthorEnrichmentController],
  providers: [FirstAuthorEnrichmentService],
  exports: [FirstAuthorEnrichmentService],
})
export class FirstAuthorEnrichmentModule {}
