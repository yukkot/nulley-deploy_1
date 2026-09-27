import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrcidScraperService } from './orcid-scraper.service';
import { OrcidScraperController } from './orcid-scraper.controller';
import { OrcidEnrichmentService } from './orcid-enrichment.service';
import { PublicationAuthorship } from '../../publication-details/entities/publication-authorship.entity';
import { PublicationDetail } from '../../publication-details/entities/publication-detail.entity';
import { ResearcherProfile } from '../../researcher-profiles/entities/researcher-profile.entity';

@Module({
  imports: [
    HttpModule,
    TypeOrmModule.forFeature([PublicationAuthorship, PublicationDetail, ResearcherProfile]),
  ],
  controllers: [OrcidScraperController],
  providers: [OrcidScraperService, OrcidEnrichmentService],
  exports: [OrcidScraperService, OrcidEnrichmentService],
})
export class OrcidScraperModule {}