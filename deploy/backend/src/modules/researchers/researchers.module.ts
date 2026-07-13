import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Researcher } from './entities/researcher.entity';
import { Area } from '../areas/entities/area.entity';
import { PublicationDetail } from '../publication-details/entities/publication-detail.entity';
import { PublicationAuthorship } from '../publication-details/entities/publication-authorship.entity';
import { ResearchersService } from './researchers.service';
import { ResearchersController } from './researchers.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Researcher, Area, PublicationDetail, PublicationAuthorship])],
  controllers: [ResearchersController],
  providers: [ResearchersService],
  exports: [ResearchersService],
})
export class ResearchersModule {}