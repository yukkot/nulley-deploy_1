import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';
import { ManualPublicationsService } from './manual-publications.service';
import {
  CreateManualPublicationDto,
  UpdateManualPublicationDto,
} from './dto/create-manual-publication.dto';

@Controller('publication-details/manual')
export class ManualPublicationsController {
  constructor(private readonly manualService: ManualPublicationsService) {}

  /** GET /publication-details/manual — Lista todas las publicaciones manuales (público) */
  @Get()
  findAll() {
    return this.manualService.findAllManual();
  }

  /** POST /publication-details/manual — Crea una publicación manual (admin) */
  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() dto: CreateManualPublicationDto) {
    return this.manualService.create(dto);
  }

  /** PATCH /publication-details/manual/:id — Edita una publicación manual (admin) */
  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateManualPublicationDto,
  ) {
    return this.manualService.update(id, dto);
  }

  /** DELETE /publication-details/manual/:id — Elimina una publicación manual (admin) */
  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.manualService.remove(id);
  }

  /** POST /publication-details/manual/bibtex — Importa desde BibTeX (admin) */
  @Post('bibtex')
  @UseGuards(JwtAuthGuard)
  createFromBibtex(
    @Body()
    body: {
      bibtex: string;
      mappings: Array<{
        bibtexKey: string;
        researcherId: string;
        authorPosition: number | null;
      }>;
    },
  ) {
    return this.manualService.createFromBibtex(body.bibtex, body.mappings ?? []);
  }

  /** POST /publication-details/manual/parse-bibtex — Solo parsea, no guarda (admin) */
  @Post('parse-bibtex')
  @UseGuards(JwtAuthGuard)
  parseBibtex(@Body() body: { bibtex: string }) {
    return this.manualService.parseBibtex(body.bibtex);
  }
}