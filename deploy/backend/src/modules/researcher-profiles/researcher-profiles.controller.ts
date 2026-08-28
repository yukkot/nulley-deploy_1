import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ResearcherProfilesService } from './researcher-profiles.service';
import { CreateResearcherProfileDto } from './dto/create-researcher-profile.dto';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';

@Controller('researcher-profiles')
export class ResearcherProfilesController {
  constructor(
    private readonly researcherProfilesService: ResearcherProfilesService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() dto: CreateResearcherProfileDto) {
    return this.researcherProfilesService.create(dto);
  }

  @Get()
  findAll() {
    return this.researcherProfilesService.findAll();
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.researcherProfilesService.remove(id);
  }
}