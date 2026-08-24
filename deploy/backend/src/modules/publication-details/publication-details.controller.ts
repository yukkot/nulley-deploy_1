import {Controller,Get,Param,ParseUUIDPipe,Post,UseGuards} from '@nestjs/common';
import { PublicationDetailsService } from './publication-details.service';
import { ScopusFetcherService } from '../scopus-fetcher/scopus-fetcher.service';
import { WosFetcherService } from '../wos-fetcher/wos-fetcher.service';
import { SjrResolverService } from '../sjr-resolver/sjr-resolver.service';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';

@Controller('publication-details')
export class PublicationDetailsController {
  constructor(
    private readonly publicationDetailsService: PublicationDetailsService,
    private readonly scopusFetcherService: ScopusFetcherService,
    private readonly wosFetcherService: WosFetcherService,
    private readonly sjrResolverService: SjrResolverService,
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

  @Get('researcher/:researcherId')
  findByResearcher(
    @Param('researcherId', ParseUUIDPipe) researcherId: string,
  ) {
    return this.publicationDetailsService.findByResearcher(researcherId);
  }

  @Post('rebuild-from-snapshots')
  async rebuildFromSnapshots() {
    const reset = await this.publicationDetailsService.resetAll();
    const scopus = await this.scopusFetcherService.reprocessAllSnapshots();
    const wos = await this.wosFetcherService.reprocessAllSnapshots();
    return {
      reset,
      scopus,
      wos,
      message:
        'Rebuild complete. All publications were re-processed from MongoDB snapshots; no external API calls were made.',
    };
  }
}
