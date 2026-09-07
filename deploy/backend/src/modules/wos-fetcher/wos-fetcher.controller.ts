import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { WosFetcherService } from './wos-fetcher.service';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';

@Controller('wos-fetcher')
export class WosFetcherController {
  constructor(private readonly wosFetcherService: WosFetcherService) {}

  /**
   * GET /wos-fetcher/test/:researcherId — PROTEGIDO.
   *
   * Consume la cuota de la API de Clarivate, así que no puede quedar pública.
   * El id además se interpola en la query de búsqueda (AI=...), de modo que
   * sin validar el formato se pueden inyectar operadores y forzar un barrido
   * completo del índice.
   */
  @Get('test/:researcherId')
  @UseGuards(JwtAuthGuard)
  test(@Param('researcherId') researcherId: string) {
    if (!/^[A-Za-z0-9-]{1,32}$/.test(researcherId)) {
      throw new BadRequestException('Invalid WOS researcher ID');
    }
    return this.wosFetcherService.testByExternalId(researcherId);
  }

  /**
   * POST /wos-fetcher/sync
   * syncs every WOS profile registered in the database.
   */
  @Post('sync')
  @UseGuards(JwtAuthGuard)
  syncAll() {
    return this.wosFetcherService.syncAllProfiles();
  }

  /**
   * POST /wos-fetcher/sync/:profileId
   * syncs a single profile by its internal UUID. Useful for ad-hoc
   * refreshes after editing a researcher.
   */
  @Post('sync/:profileId')
  @UseGuards(JwtAuthGuard)
  syncOne(@Param('profileId', ParseUUIDPipe) profileId: string) {
    return this.wosFetcherService.syncOneProfile(profileId);
  }
}