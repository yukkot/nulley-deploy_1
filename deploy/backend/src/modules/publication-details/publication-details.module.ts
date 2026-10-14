import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PublicationDetail } from './entities/publication-detail.entity';
import { PublicationAuthorship } from './entities/publication-authorship.entity';
import { PublicationDetailsService } from './publication-details.service';
import { PublicationDetailsController } from './publication-details.controller';
import { ManualPublicationsService } from './manual-publications.service';
import { ManualPublicationsController } from './manual-publications.controller';
import { ResearcherProfile } from '../researcher-profiles/entities/researcher-profile.entity';
import { ScopusFetcherModule } from '../scopus-fetcher/scopus-fetcher.module';
import { WosFetcherModule } from '../wos-fetcher/wos-fetcher.module';
import { JcrResolverModule } from '../jcr-resolver/jcr-resolver.module';
import { SjrResolverModule } from '../sjr-resolver/sjr-resolver.module';
import { FirstAuthorEnrichmentModule } from '../first-author-enrichment/first-author-enrichment.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([PublicationDetail, PublicationAuthorship, ResearcherProfile]),
    JcrResolverModule,
    SjrResolverModule,
    forwardRef(() => ScopusFetcherModule),
    forwardRef(() => WosFetcherModule),
    forwardRef(() => FirstAuthorEnrichmentModule),
  ],
  controllers: [PublicationDetailsController, ManualPublicationsController],
  providers: [PublicationDetailsService, ManualPublicationsService],
  exports: [PublicationDetailsService, ManualPublicationsService],
})
export class PublicationDetailsModule {}