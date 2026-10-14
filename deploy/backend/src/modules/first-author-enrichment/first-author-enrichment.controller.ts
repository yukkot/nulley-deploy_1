import { Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';
import { FirstAuthorEnrichmentService } from './first-author-enrichment.service';

@Controller('first-author-enrichment')
@UseGuards(JwtAuthGuard)
export class FirstAuthorEnrichmentController {
  constructor(private readonly enrichmentService: FirstAuthorEnrichmentService) {}

  /** POST /first-author-enrichment/jobs[?force=true] — inicia el job en background */
  @Post('jobs')
  start(@Query('force') force?: string) {
    return this.enrichmentService.startEnrichJob({
      trigger: 'manual',
      force: force === 'true',
      resolveScopusFirst: true,
    });
  }

  /** GET /first-author-enrichment/jobs/latest — el último job (también los que lanzó un sync) */
  @Get('jobs/latest')
  latest() {
    return { job: this.enrichmentService.getLatestJob() };
  }

  /** GET /first-author-enrichment/jobs/:jobId — consulta el estado */
  @Get('jobs/:jobId')
  status(@Param('jobId', ParseUUIDPipe) jobId: string) {
    return this.enrichmentService.getJob(jobId);
  }

  /** GET /first-author-enrichment/unresolved — lo que sigue en Unknown y por qué */
  @Get('unresolved')
  unresolved() {
    return this.enrichmentService.getUnresolvedSummary();
  }
}
