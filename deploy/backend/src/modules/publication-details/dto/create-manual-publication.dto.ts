// DTOs de publicaciones manuales (formulario o BibTeX).
//
// Son CLASES, no interfaces: el ValidationPipe global de main.ts solo puede
// validar tipos que existan en runtime, así que con una interfaz el body
// llegaba al servicio sin pasar por whitelist ni forbidNonWhitelisted.
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { DOCUMENT_TYPES, DocumentType } from '../document-type.util';

export class ManualAuthorInput {
  /** UUID del researcher en el sistema */
  @IsUUID()
  researcherId: string;

  /** 1 = primer autor. null = no especificado */
  @IsOptional()
  @IsInt()
  @Min(1)
  authorPosition: number | null;
}

export class CreateManualPublicationDto {
  @IsString()
  @MaxLength(1000)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  journal?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  issn?: string | null;

  @IsInt()
  year: number;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  publishedDate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  doi?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  citedByCount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  url?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  quartile?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  jif?: string | null;

  @IsIn(['form', 'bibtex'])
  manualSource: 'form' | 'bibtex';

  /** Tipo de documento; en BibTeX sale del tipo de entrada (@inproceedings → CONFERENCE). */
  @IsOptional()
  @IsIn([...DOCUMENT_TYPES])
  documentType?: DocumentType | null;

  /** Investigadores UCN asociados a esta publicación */
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ManualAuthorInput)
  authors: ManualAuthorInput[];
}

export class UpdateManualPublicationDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  journal?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  issn?: string | null;

  @IsOptional()
  @IsInt()
  year?: number;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  publishedDate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  doi?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  citedByCount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  url?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  quartile?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  jif?: string | null;
}

/** Mapeo entrada BibTeX → investigador, para POST /manual/bibtex. */
export class BibtexMappingDto {
  @IsString()
  @MaxLength(200)
  bibtexKey: string;

  @IsUUID()
  researcherId: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  authorPosition: number | null;
}

export class ImportBibtexDto {
  // El parser recorre el texto con una regex global; acotar la entrada evita
  // que un cuerpo enorme lo convierta en un problema de CPU. El límite real
  // lo pone antes body-parser (100 kb por defecto en Nest).
  @IsString()
  @MaxLength(100000)
  bibtex: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BibtexMappingDto)
  mappings?: BibtexMappingDto[];
}

export class ParseBibtexDto {
  @IsString()
  @MaxLength(100000)
  bibtex: string;
}
