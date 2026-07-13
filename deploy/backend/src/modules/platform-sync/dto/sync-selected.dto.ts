import { IsArray, IsOptional, IsUUID } from 'class-validator';

export class SyncSelectedDto {
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  researcherIds?: string[];
}