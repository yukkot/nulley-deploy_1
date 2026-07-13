import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ResearchersService } from './researchers.service';
import { CreateResearcherDto } from './dto/create-researcher.dto';
import { UpdateResearcherAreaDto } from './dto/update-researcher-area.dto';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';

@Controller('researchers')
export class ResearchersController {
  constructor(private readonly researchersService: ResearchersService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() dto: CreateResearcherDto) {
    return this.researchersService.create(dto);
  }

  @Get()
  findAll() {
    return this.researchersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.researchersService.findOne(id);
  }

  @Patch(':id/area')
  @UseGuards(JwtAuthGuard)
  updateArea(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateResearcherAreaDto,
  ) {
    return this.researchersService.updateArea(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.researchersService.remove(id);
  }
}