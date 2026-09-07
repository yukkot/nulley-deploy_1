import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiSnapshotsService } from './api-snapshots.service';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';

// Devuelve rawResponse: el JSON sin filtrar de Clarivate y Elsevier, que es
// data licenciada y no redistribuible. Todo el controlador va detrás del guard.
@Controller('api-snapshots')
@UseGuards(JwtAuthGuard)
export class ApiSnapshotsController {
  constructor(private readonly apiSnapshotsService: ApiSnapshotsService) {}

  /**
   * GET /api-snapshots?limit=20&skip=0
   * → Paginated audit list (raw payload omitted to keep responses small).
   */
  @Get()
  list(
    @Query('limit') limit = '50',
    @Query('skip') skip = '0',
  ) {
    return this.apiSnapshotsService.list(Number(limit), Number(skip));
  }

  /**
   * GET /api-snapshots/latest/:platform/:externalId
   * → Latest successful snapshot for that (platform, externalId) pair.
   */
  @Get('latest/:platform/:externalId')
  async findLatest(
    @Param('platform') platform: string,
    @Param('externalId') externalId: string,
  ) {
    const snapshot = await this.apiSnapshotsService.findLatest(
      platform.toUpperCase(),
      externalId,
    );
    if (!snapshot) {
      throw new NotFoundException(
        `No snapshot found for ${platform.toUpperCase()}/${externalId}`,
      );
    }
    return snapshot;
  }

  /**
   * GET /api-snapshots/:id
   * → Full snapshot by id, with the raw payload included.
   */
  @Get(':id')
  async findOne(@Param('id') id: string) {
    const snapshot = await this.apiSnapshotsService.findById(id);
    if (!snapshot) {
      throw new NotFoundException(`Snapshot ${id} not found`);
    }
    return snapshot;
  }
}
