import { Controller, Get, Param, Post, Query, BadRequestException, UseGuards } from '@nestjs/common';
import { OrcidScraperService } from './orcid-scraper.service';
import { OrcidEnrichmentService } from './orcid-enrichment.service';
import { JwtAuthGuard } from '../../auth/guards/jwt.auth.guard';

@Controller('scraper')
export class OrcidScraperController {
  constructor(
    private readonly orcidScraperService: OrcidScraperService,
    private readonly orcidEnrichmentService: OrcidEnrichmentService,
  ) {}

  @Get('orcid/academic')
  async getAcademicPublications(@Query('name') name: string) {
    if (!name) throw new BadRequestException('You must provide ?name= as a query parameter');
    return this.orcidScraperService.getAcademicByName(name);
  }

  @Get('orcid/by-id/:orcidId')
  async getByOrcidId(@Param('orcidId') orcidId: string) {
    if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(orcidId)) {
      throw new BadRequestException(`Invalid ORCID iD format: "${orcidId}"`);
    }
    return this.orcidScraperService.getAcademicByOrcidId(orcidId);
  }

  /** POST /scraper/orcid/enrich-author-position — inicia el job en background */
  @Post('orcid/enrich-author-position')
  @UseGuards(JwtAuthGuard)
  startEnrichment(@Query('force') force?: string) {
    return this.orcidEnrichmentService.startEnrichJob(force === 'true');
  }

  /** GET /scraper/orcid/enrich-author-position/:jobId — consulta el estado */
  @Get('orcid/enrich-author-position/:jobId')
  @UseGuards(JwtAuthGuard)
  getEnrichmentStatus(@Param('jobId') jobId: string) {
    return this.orcidEnrichmentService.getJob(jobId);
  }
}