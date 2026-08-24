import { Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ScopusFetcherService } from './scopus-fetcher.service';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';


@Controller('scopus-fetcher')
export class ScopusFetcherController {
  constructor(private readonly scopusFetcherService: ScopusFetcherService) {}

  /**
   * GET /scopus-fetcher/test/:scopusAuthorId
   * Example:
   *   curl http://localhost:3000/scopus-fetcher/test/57221263468
   */
  @Get('test/:scopusAuthorId')
  test(@Param('scopusAuthorId') scopusAuthorId: string) {
    return this.scopusFetcherService.testByExternalId(scopusAuthorId);
  }

  /**
   * POST /scopus-fetcher/sync
   * syncs every Scopus profile registered in the database.
   */
  @Post('sync')
  @UseGuards(JwtAuthGuard)
  syncAll() {
    return this.scopusFetcherService.syncAllProfiles();
  }

  /**
   * POST /scopus-fetcher/sync/:profileId
   * syncs a single profile by its internal UUID. Useful for ad-hoc
   */
  @Post('sync/:profileId')
  @UseGuards(JwtAuthGuard)
  syncOne(@Param('profileId', ParseUUIDPipe) profileId: string) {
    return this.scopusFetcherService.syncOneProfile(profileId);
  }

  /**
   * POST /scopus-fetcher/resolve-first-authors — PROTEGIDO.
   *
   * Rellena isFirstAuthor en las autorias de Scopus que lo tengan en null.
   * El sync normal ya lo hace para lo que sincroniza; esto sirve para el
   * backfill del historico, o para reintentar lo que quedo sin resolver.
   * Es idempotente: solo mira las autorias con el campo vacio.
   */
  @Post('resolve-first-authors')
  @UseGuards(JwtAuthGuard)
  resolveFirstAuthors() {
    return this.scopusFetcherService.resolveMissingFirstAuthors();
  }
}