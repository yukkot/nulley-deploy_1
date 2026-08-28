import { IsOptional, IsUUID } from 'class-validator';

export class UpdateResearcherAreaDto {
  @IsOptional()
  @IsUUID()
  areaId: string | null;
}