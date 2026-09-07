import { Controller, Get, NotFoundException, Param, UseGuards } from '@nestjs/common';
import { ImportsService } from './imports.service';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';

// Devuelve rawRows: el contenido literal del Excel institucional que sube el
// admin. Todo el controlador va detrás del guard.
@Controller('imports')
@UseGuards(JwtAuthGuard)
export class ImportsController {
  constructor(private readonly importsService: ImportsService) {}

  @Get()
  findRecent() {
    return this.importsService.findRecent();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const record = await this.importsService.findById(id);
    if (!record) {
      throw new NotFoundException(`Import ${id} not found`);
    }
    return record;
  }
}
