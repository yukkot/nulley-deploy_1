import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Express } from 'express';
import { ExcelService } from '../excel/excel.service';
import { JcrImportService } from '../jcr-resolver/jcr-import.service';
import { PublicationDetailsService } from '../publication-details/publication-details.service';
import { SjrResolverService } from '../sjr-resolver/sjr-resolver.service';
import { JwtAuthGuard } from '../auth/guards/jwt.auth.guard';

/**
 * Multer usa memoryStorage, así que el archivo entero se carga en el heap del
 * proceso ANTES de que corran las validaciones de MIME y extensión. Sin tope,
 * una sola subida grande (o unas pocas en paralelo) tumban el contenedor.
 * 25 MB deja margen sobre el CSV de Scimago, que ronda los 11 MB.
 */
const UPLOAD_LIMITS = { fileSize: 25 * 1024 * 1024, files: 1, fields: 10 };

@Controller('upload')
export class UploadController {
  private static readonly ACCEPTED_MIMETYPES = [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'application/octet-stream',
  ];

  private static readonly ACCEPTED_CSV_MIMETYPES = [
    'text/csv',
    'application/csv',
    'text/plain',
    'application/vnd.ms-excel',
    'application/octet-stream',
  ];

  private static readonly ACCEPTED_JSON_MIMETYPES = [
    'application/json',
    'text/json',
    'application/octet-stream',
  ];

  constructor(
    private readonly excelService: ExcelService,
    private readonly jcrImportService: JcrImportService,
    private readonly publicationDetailsService: PublicationDetailsService,
    private readonly sjrResolverService: SjrResolverService,
  ) {}

  /**
   * GET /upload/status — PROTEGIDO. Qué hay cargado hoy: ediciones del JCR en
   * la base, si el CSV de Scimago está en memoria (se pierde al reiniciar el
   * backend) y cuántas publicaciones tienen cuartil e índice WoS.
   */
  @Get('status')
  @UseGuards(JwtAuthGuard)
  async status() {
    const [jcr, publications] = await Promise.all([
      this.jcrImportService.status(),
      this.publicationDetailsService.metricsCoverage(),
    ]);
    return {
      jcr,
      sjr: {
        loaded: this.sjrResolverService.ready,
        journals: this.sjrResolverService.indexedCount,
      },
      publications,
    };
  }

  /** POST /upload/excel — PROTEGIDO. multipart/form-data con campo "file". */
  @Post('excel')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', { limits: UPLOAD_LIMITS }))
  async uploadExcel(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file received under field "file"');
    }
    const isAcceptedMime = UploadController.ACCEPTED_MIMETYPES.includes(file.mimetype);
    const hasExcelExtension = /\.(xlsx|xls)$/i.test(file.originalname);
    if (!isAcceptedMime || !hasExcelExtension) {
      throw new BadRequestException(
        `Unsupported file: ${file.originalname} (${file.mimetype}). Expected an Excel file (.xlsx or .xls).`,
      );
    }
    return this.excelService.importFromBuffer(file.buffer, file.originalname);
  }

  /**
   * POST /upload/jcr?year=2025 — PROTEGIDO. multipart/form-data con campo
   * "file": el JSON reducido de siempre o el export completo del JCR en
   * .xlsx / .csv (con Editions y Category quartiles JSON).
   */
  @Post('jcr')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', { limits: UPLOAD_LIMITS }))
  async uploadJcr(
    @UploadedFile() file: Express.Multer.File,
    @Query('year') year?: string,
  ) {
    if (!file) {
      throw new BadRequestException('No file received under field "file"');
    }
    const isJson = /\.json$/i.test(file.originalname) &&
      UploadController.ACCEPTED_JSON_MIMETYPES.includes(file.mimetype);
    const isXlsx = /\.xlsx$/i.test(file.originalname) &&
      UploadController.ACCEPTED_MIMETYPES.includes(file.mimetype);
    const isCsv = /\.csv$/i.test(file.originalname) &&
      UploadController.ACCEPTED_CSV_MIMETYPES.includes(file.mimetype);
    if (!isJson && !isXlsx && !isCsv) {
      throw new BadRequestException(
        `Unsupported file: ${file.originalname} (${file.mimetype}). Expected a .json, .xlsx or .csv file.`,
      );
    }

    const jcrYear = year ? parseInt(year, 10) : new Date().getFullYear();
    if (!Number.isInteger(jcrYear) || jcrYear < 1990 || jcrYear > 2100) {
      throw new BadRequestException(`Invalid year: ${year}`);
    }

    const importResult = await this.jcrImportService.importFromBuffer(file.buffer, jcrYear, file.originalname);
    const reapply = await this.publicationDetailsService.reapplyMetrics();
    return { ...importResult, reapply };
  }

  /** POST /upload/sjr — PROTEGIDO. multipart/form-data con campo "file" (CSV de Scimago). */
  @Post('sjr')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', { limits: UPLOAD_LIMITS }))
  async uploadSjr(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file received under field "file"');
    }
    const isCsv =
      ['text/csv', 'application/csv', 'application/octet-stream', 'text/plain'].includes(file.mimetype) ||
      /\.csv$/i.test(file.originalname);
    if (!isCsv) {
      throw new BadRequestException(
        `Unsupported file: ${file.originalname} (${file.mimetype}). Expected a .csv file.`,
      );
    }
    const result = this.sjrResolverService.reloadFromBuffer(file.buffer);
    const reapply = await this.publicationDetailsService.reapplyMetrics();
    return {
      message: 'Scimago CSV loaded into memory successfully.',
      indexed: result.indexed,
      reapply,
    };
  }
}