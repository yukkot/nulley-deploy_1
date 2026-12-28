import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { StatisticsService } from './statistics.service';
 
import { IsArray, IsUUID, ArrayMinSize } from 'class-validator';
 
export class CounterfactualGroupDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  researcherIds: string[];
}
 

@Controller('statistics')
export class StatisticsController {
  constructor(private readonly statisticsService: StatisticsService) {}

  @Post('counterfactual-group')
  counterfactualGroup(@Body() dto: CounterfactualGroupDto) {
    return this.statisticsService.getCounterfactualGroup(dto.researcherIds);
  }

  /**
   * GET /statistics/yearly-per-researcher?platform=ALL|WOS|SCOPUS
   * → Publications per year per researcher (deduplicated across platforms,
   *   counts each paper once even if co-authored by multiple UCN people).
   *
   * `platform` restringe el conteo a las publicaciones de esa plataforma; en
   * WOS solo suman las de revistas SCIE o SSCI. Ausente o ALL cuenta todas.
   * Un valor desconocido es 400.
   */
  @Get('yearly-per-researcher')
  yearlyPerResearcher(@Query('platform') platform?: string) {
    return this.statisticsService.getYearlyPublicationsPerResearcher(platform);
  }

  /**
   * GET /statistics/global-yearly
   * → Institution-wide totals per year for the dashboard summary chart.
   */
  @Get('global-yearly')
  globalYearly() {
    return this.statisticsService.getGlobalYearlyTotals();
  }

  /**
   * GET /statistics/counterfactual/:researcherId
   * → What the institution loses if this researcher leaves.
   */
  @Get('counterfactual/:researcherId')
  counterfactual(@Param('researcherId', ParseUUIDPipe) researcherId: string) {
    return this.statisticsService.getCounterfactual(researcherId);
  }
}
