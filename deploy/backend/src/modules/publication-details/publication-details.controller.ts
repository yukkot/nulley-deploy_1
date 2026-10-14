import {Controller,Get,Inject,Param,ParseUUIDPipe,Post,Query,UseGuards,forwardRef} from '@nestjs/common';
import { PublicationDetailsService } from './publication-details.service';
import { ScopusFetcherService } from '../scopus-fetcher/scopus-fetcher.service';
import { WosFetcherService } from '../wos-fetcher/wos-fetcher.service';
import { SjrResolverService } from '../sjr-resolver/sjr-resolver.service';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';
import { FirstAuthorEnrichmentService } from '../first-author-enrichment/first-author-enrichment.service';

@Controller('publication-details')
export class PublicationDetailsController {
  constructor(
    private readonly publicationDetailsService: PublicationDetailsService,
    private readonly scopusFetcherService: ScopusFetcherService,
    private readonly wosFetcherService: WosFetcherService,
    private readonly sjrResolverService: SjrResolverService,
    @Inject(forwardRef(() => FirstAuthorEnrichmentService))
    private readonly enrichmentService: FirstAuthorEnrichmentService,
  ) {}

  /**
   * POST /publication-details/reapply-metrics — PROTEGIDO.
   *
   * Recarga el CSV de Scimago desde disco y vuelve a resolver cuartil JCR +
   * cuartil SJR sobre las publicaciones que YA estan en la base, por ISSN.
   * No llama a ninguna API externa y no borra nada.
   *
   * Es el paso a correr despues de dejar un scimago_journal_rank.csv nuevo en
   * data/: sin esto las publicaciones existentes quedan con sjrQuartile null y
   * el grafico de cuartiles en modo SCOPUS se ve vacio.
   */
  @Post('reapply-metrics')
  @UseGuards(JwtAuthGuard)
  async reapplyMetrics() {
    const sjr = this.sjrResolverService.reload();
    const reapply = await this.publicationDetailsService.reapplyMetrics();
    return {
      scimago: {
        csvLoaded: sjr.ready,
        journalsIndexed: sjr.indexed,
      },
      reapply,
      message: sjr.ready
        ? 'Metrics reapplied from the JCR table and the Scimago CSV. No external API calls were made.'
        : 'Scimago CSV not found in data/ — only JCR metrics were reapplied. ' +
          'Download it from https://www.scimagojr.com/journalrank.php and save it as data/scimago_journal_rank.csv.',
    };
  }

  @Get()
  findAll() {
    return this.publicationDetailsService.findAll();
  }

  /** GET /publication-details/researcher/:id?platform=ALL|WOS|SCOPUS */
  @Get('researcher/:researcherId')
  findByResearcher(
    @Param('researcherId', ParseUUIDPipe) researcherId: string,
    @Query('platform') platform?: string,
  ) {
    return this.publicationDetailsService.findByResearcher(researcherId, platform);
  }

  /**
   * POST /publication-details/rebuild-from-snapshots — PROTEGIDO.
   *
   * Hace TRUNCATE de publication_details y publication_authorships antes de
   * reprocesar los snapshots de Mongo, así que borra el dataset completo si
   * algo sale mal a mitad de camino. Además del guard lleva un límite propio
   * de 2 ejecuciones por hora: es una operación pesada y no hay motivo para
   * dispararla en ráfaga.
   */
  @Post('rebuild-from-snapshots')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { ttl: 3600000, limit: 2 } })
  async rebuildFromSnapshots() {
    const reset = await this.publicationDetailsService.resetAll();
    const scopus = await this.scopusFetcherService.reprocessAllSnapshots();
    const wos = await this.wosFetcherService.reprocessAllSnapshots();
    // El TRUNCATE se llevó los veredictos de primer autor que no vienen en
    // los snapshots (resolver de Scopus, Crossref, OpenAlex). Se recalculan
    // en background; el avance se ve en Admin → Enrich Author Position.
    const enrichment = this.enrichmentService.startEnrichJob({
      trigger: 'rebuild',
      resolveScopusFirst: true,
    });
    return {
      reset,
      scopus,
      wos,
      enrichmentJobId: enrichment.id,
      message:
        'Rebuild complete. All publications were re-processed from MongoDB snapshots. ' +
        'First-author data is being re-resolved in the background (Scopus, Crossref, OpenAlex).',
    };
  }
}
