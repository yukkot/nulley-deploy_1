import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { stream as ExcelStream } from 'exceljs';
import { Readable } from 'stream';
import { parse } from 'csv-parse/sync';
import { JournalImpact } from './entities/journal-impact.entity';
import { JcrResolverService } from './jcr-resolver.service';
import {
  CategoryQuartile,
  normalizeEdition,
  sortEditions,
} from './wos-edition.util';

/** Una revista del archivo, ya con los nombres de campo unificados. */
interface JcrRow {
  rank: number | null;
  journalName: string | null;
  publisher: string | null;
  issn: string | null;
  eissn: string | null;
  jif: string | null;
  quartile: string | null;
  editions: string[];
  categories: string[];
  categoryQuartiles: CategoryQuartile[] | null;
  jcrYear: number | null;
}

/**
 * Encabezados aceptados para cada campo, ya normalizados (minúsculas, sin
 * espacios ni símbolos). Cubren el JSON reducido que se usaba antes
 * (journalName, jif, quartile...) y el export completo del JCR
 * (Journal name, 2025 JIF, JIF quartile, Editions, Category quartiles JSON...).
 */
const HEADER_ALIASES: Record<keyof JcrRow, string[]> = {
  rank: ['rank'],
  journalName: ['journalname', 'journal', 'fulljournaltitle'],
  publisher: ['publisher'],
  issn: ['issn'],
  eissn: ['eissn'],
  jif: ['jif', 'journalimpactfactor'],
  quartile: ['quartile', 'jifquartile'],
  editions: ['editions', 'edition'],
  categories: ['categories', 'category'],
  categoryQuartiles: ['categoryquartilesjson', 'categoryquartiles'],
  jcrYear: ['jcryear'],
};

/** "2025 JIF" del export del JCR: el año va en el encabezado. */
const YEAR_JIF_HEADER = /^\d{4}jif$/;

@Injectable()
export class JcrImportService {
  private readonly logger = new Logger(JcrImportService.name);

  constructor(
    @InjectRepository(JournalImpact)
    private readonly journalImpactRepository: Repository<JournalImpact>,
    private readonly jcrResolver: JcrResolverService,
  ) {}

  /**
   * Procesa el archivo del JCR subido (.json, .xlsx o .csv):
   *   1. Lo lee y unifica los nombres de columna.
   *   2. Descarta filas sin ISSN ni eISSN (no sirven para el match).
   *   3. Normaliza el ISSN y deduplica (último gana).
   *   4. Reemplaza la tabla journal_impact para ese año.
   *   5. Recarga el índice en memoria del resolver.
   *
   * Si el archivo trae la columna "JCR year" con un único año, ese año manda
   * sobre el del formulario: así un export 2025 no queda guardado como 2026
   * porque el formulario traía el año actual por defecto.
   */
  async importFromBuffer(
    buffer: Buffer,
    fallbackYear: number,
    filename = 'jcr.json',
  ): Promise<{
    jcrYear: number;
    totalInFile: number;
    withIssn: number;
    withoutIssn: number;
    saved: number;
    withEditions: number;
  }> {
    const rawRows = await this.readRows(buffer, filename);
    const rows = rawRows.map((r) => this.toJcrRow(r)).filter((r) => r.journalName || r.issn || r.eissn);

    const fileYears = new Set(rows.map((r) => r.jcrYear).filter((y): y is number => y != null));
    const jcrYear = fileYears.size === 1 ? [...fileYears][0] : fallbackYear;
    if (fileYears.size === 1 && jcrYear !== fallbackYear) {
      this.logger.warn(`El archivo es del JCR ${jcrYear}; se usa ese año en vez de ${fallbackYear}`);
    }

    const totalInFile = rows.length;
    let withoutIssn = 0;

    const byIssn = new Map<string, JournalImpact>();
    for (const row of rows) {
      const issn = row.issn ? this.jcrResolver.normalizeIssn(row.issn) : '';
      const eissn = row.eissn ? this.jcrResolver.normalizeIssn(row.eissn) : '';
      // La PK es el ISSN impreso; las revistas solo electrónicas usan el eISSN.
      const key = this.isIssn(issn) ? issn : this.isIssn(eissn) ? eissn : '';
      if (!key) {
        withoutIssn += 1;
        continue;
      }

      byIssn.set(key, {
        issn: key,
        eissn: this.isIssn(eissn) && eissn !== key ? eissn : null,
        journalName: row.journalName,
        publisher: row.publisher,
        jif: row.jif,
        quartile: row.quartile,
        rank: row.rank,
        editions: row.editions.length ? row.editions.join(';') : null,
        categories: row.categories.length ? row.categories.join('; ') : null,
        categoryQuartiles: row.categoryQuartiles,
        jcrYear,
      } as JournalImpact);
    }

    const entries = Array.from(byIssn.values());

    await this.journalImpactRepository.delete({ jcrYear });
    const BATCH = 1000;
    for (let i = 0; i < entries.length; i += BATCH) {
      await this.journalImpactRepository.save(entries.slice(i, i + BATCH));
    }

    await this.jcrResolver.reload();

    const result = {
      jcrYear,
      totalInFile,
      withIssn: entries.length,
      withoutIssn,
      saved: entries.length,
      withEditions: entries.filter((e) => e.editions).length,
    };
    this.logger.log(
      `JCR ${jcrYear} importado: ${result.saved} revistas guardadas ` +
        `(${result.withEditions} con índice WoS; ${withoutIssn} descartadas sin ISSN de ${totalInFile} totales)`,
    );
    return result;
  }

  // ─── Lectura del archivo ─────────────────────────────────────────────────

  private async readRows(buffer: Buffer, filename: string): Promise<Record<string, unknown>[]> {
    const name = filename.toLowerCase();
    if (name.endsWith('.xlsx')) return this.readXlsx(buffer);
    if (name.endsWith('.csv')) return this.readCsv(buffer);
    return this.readJson(buffer);
  }

  private readJson(buffer: Buffer): Record<string, unknown>[] {
    let parsed: unknown;
    try {
      parsed = JSON.parse(buffer.toString('utf-8').replace(/^﻿/, ''));
    } catch {
      throw new BadRequestException('The file is not valid JSON');
    }
    if (!Array.isArray(parsed)) {
      throw new BadRequestException('The JSON must be an array of journals');
    }
    return parsed as Record<string, unknown>[];
  }

  private readCsv(buffer: Buffer): Record<string, unknown>[] {
    const content = buffer.toString('utf-8').replace(/^﻿/, '');
    const firstLine = content.split(/\r?\n/, 1)[0] ?? '';
    const delimiter = [';', '\t', ','].reduce(
      (best, d) => (firstLine.split(d).length > firstLine.split(best).length ? d : best),
      ';',
    );
    let matrix: string[][];
    try {
      matrix = parse(content, {
        delimiter,
        relax_column_count: true,
        relax_quotes: true,
        skip_empty_lines: true,
      });
    } catch (err) {
      throw new BadRequestException(`Could not read the CSV: ${(err as Error).message}`);
    }
    const table = this.newTable();
    for (const cells of matrix) table.push(cells);
    return table.result();
  }

  /**
   * Lee el .xlsx fila por fila (streaming) en vez de cargar el libro entero:
   * con el export completo del JCR (~20.000 revistas y decenas de columnas)
   * la carga completa agotaba la memoria del backend ("JavaScript heap out of
   * memory"). Solo se lee la primera hoja y solo se guardan las columnas que
   * usa el importador.
   */
  private async readXlsx(buffer: Buffer): Promise<Record<string, unknown>[]> {
    const table = this.newTable();
    const reader = new ExcelStream.xlsx.WorkbookReader(Readable.from(buffer), {
      worksheets: 'emit',
      sharedStrings: 'cache',
      hyperlinks: 'ignore',
      styles: 'ignore',
      entries: 'ignore',
    });
    const sheets = reader[Symbol.asyncIterator]();
    let hasSheet = false;
    try {
      // Se pide solo la primera hoja y se cierra el lector, sin recorrer el resto.
      const first = await sheets.next();
      try {
        if (!first.done) {
          hasSheet = true;
          for await (const row of first.value) {
            // row.values empieza en el índice 1 (columna A) y puede tener huecos.
            const values = (row.values as unknown[]) ?? [];
            table.push(Array.from(values.slice(1), (v) => this.cellText(v)));
          }
        }
      } finally {
        await sheets.return(undefined);
      }
    } catch {
      throw new BadRequestException('The file is not a valid Excel (.xlsx) file');
    }
    if (!hasSheet) throw new BadRequestException('The Excel file has no sheets');
    return table.result();
  }

  /** Texto plano de una celda de exceljs (fórmulas, hipervínculos, texto enriquecido). */
  private cellText(value: unknown): string {
    if (value == null) return '';
    if (typeof value !== 'object') return String(value);
    const v = value as Record<string, any>;
    if ('result' in v) return this.cellText(v.result);
    if (Array.isArray(v.richText)) return v.richText.map((t: any) => t.text ?? '').join('');
    if ('text' in v) return this.cellText(v.text);
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    return '';
  }

  /**
   * Arma objetos a partir de filas sueltas, a medida que llegan. El
   * encabezado es la primera fila que trae "Journal name" (o "ISSN"): los
   * exports del JCR pueden traer líneas de título antes de la tabla y una nota
   * de copyright al final. De cada fila se guardan solo las columnas que el
   * importador reconoce, para no retener en memoria las otras decenas.
   */
  private newTable(): { push: (cells: string[]) => void; result: () => Record<string, unknown>[] } {
    let columns: Array<{ index: number; header: string }> | null = null;
    const out: Record<string, unknown>[] = [];
    return {
      push: (cells: string[]) => {
        if (columns === null) {
          if (cells.some((c) => ['journalname', 'issn', 'fulljournaltitle'].includes(this.headerKey(c)))) {
            columns = cells
              .map((h, index) => ({ index, header: String(h ?? '').trim() }))
              .filter((c) => this.isKnownHeader(c.header));
          }
          return;
        }
        const cols = columns;
        out.push(Object.fromEntries(cols.map((c) => [c.header, cells[c.index] ?? ''])));
      },
      result: () => {
        if (columns === null) {
          throw new BadRequestException('Header row not found (expected a "Journal name" or "ISSN" column)');
        }
        return out;
      },
    };
  }

  /** ¿El encabezado corresponde a algún campo que importa el JCR? */
  private isKnownHeader(raw: string): boolean {
    const k = this.headerKey(raw);
    return YEAR_JIF_HEADER.test(k) || Object.values(HEADER_ALIASES).some((aliases) => aliases.includes(k));
  }

  // ─── Normalización de cada fila ──────────────────────────────────────────

  private headerKey(raw: unknown): string {
    return String(raw ?? '').toLowerCase().replaceAll(/[^a-z0-9]/g, '');
  }

  private pick(row: Record<string, unknown>, field: keyof JcrRow): unknown {
    const aliases = HEADER_ALIASES[field];
    for (const [key, value] of Object.entries(row)) {
      const k = this.headerKey(key);
      if (aliases.includes(k) || (field === 'jif' && YEAR_JIF_HEADER.test(k))) return value;
    }
    return undefined;
  }

  private toJcrRow(row: Record<string, unknown>): JcrRow {
    const categoryQuartiles = this.parseCategoryQuartiles(this.pick(row, 'categoryQuartiles'));

    // Las ediciones y categorías salen primero del JSON por categoría: la
    // columna "Categories" del export dice solo "Multiple" cuando hay varias.
    const editions = sortEditions([
      ...(categoryQuartiles ?? []).map((c) => c.edition),
      ...this.splitList(this.pick(row, 'editions'), /[,;|]/).map((e) => normalizeEdition(e)),
    ]);
    const categoriesFromJson = (categoryQuartiles ?? []).map((c) => c.category);
    const categories = this.unique(
      categoriesFromJson.length
        ? categoriesFromJson
        : this.splitList(this.pick(row, 'categories'), /[;|]/).filter((c) => c.toLowerCase() !== 'multiple'),
    );

    return {
      rank: this.toInt(this.pick(row, 'rank')),
      journalName: this.text(this.pick(row, 'journalName')),
      publisher: this.text(this.pick(row, 'publisher')),
      issn: this.text(this.pick(row, 'issn')),
      eissn: this.text(this.pick(row, 'eissn')),
      jif: this.text(this.pick(row, 'jif')),
      quartile: this.normalizeQuartile(this.pick(row, 'quartile')) ?? this.bestQuartile(categoryQuartiles),
      editions,
      categories,
      categoryQuartiles,
      jcrYear: this.toInt(this.pick(row, 'jcrYear')),
    };
  }

  /** [{"category":"ONCOLOGY","edition":"SCIE","quartile":"Q1",...}] → arreglo limpio. */
  private parseCategoryQuartiles(raw: unknown): CategoryQuartile[] | null {
    let value: unknown = raw;
    if (typeof raw === 'string') {
      if (!raw.trim()) return null;
      try {
        value = JSON.parse(raw);
      } catch {
        return null;
      }
    }
    if (!Array.isArray(value)) return null;
    const items = value
      .map((c: any) => ({
        category: String(c?.category ?? '').trim(),
        edition: normalizeEdition(String(c?.edition ?? '')),
        quartile: this.normalizeQuartile(c?.quartile),
        jifPercentile: c?.jifPercentile ?? null,
      }))
      .filter((c) => c.category || c.edition);
    return items.length ? items : null;
  }

  private bestQuartile(cats: CategoryQuartile[] | null): string | null {
    const qs = (cats ?? []).map((c) => c.quartile).filter((q): q is string => !!q).sort((a, b) => a.localeCompare(b));
    return qs[0] ?? null;
  }

  private splitList(raw: unknown, sep: RegExp): string[] {
    const s = this.text(raw);
    return s ? s.split(sep).map((x) => x.trim()).filter(Boolean) : [];
  }

  private unique(list: string[]): string[] {
    return [...new Set(list.filter(Boolean))];
  }

  private text(raw: unknown): string | null {
    if (raw === null || raw === undefined) return null;
    const s = String(raw).trim();
    return s === '' || s.toUpperCase() === 'N/A' ? null : s;
  }

  private toInt(raw: unknown): number | null {
    const s = this.text(raw);
    if (!s) return null;
    const n = Number.parseInt(s.replaceAll(/[^\d-]/g, ''), 10);
    return Number.isFinite(n) ? n : null;
  }

  private normalizeQuartile(value: unknown): string | null {
    const q = this.text(value)?.toUpperCase() ?? null;
    return q && ['Q1', 'Q2', 'Q3', 'Q4'].includes(q) ? q : null;
  }

  /**
   * Resumen de lo cargado en journal_impact, por edición del JCR. Lo usa el
   * panel de inicio del admin para avisar si falta subir el archivo del año.
   */
  async status(): Promise<Array<{ year: number; journals: number; withIndex: number }>> {
    const rows = await this.journalImpactRepository
      .createQueryBuilder('j')
      .select('j.jcrYear', 'year')
      .addSelect('COUNT(*)', 'journals')
      .addSelect('COUNT(j.editions)', 'withIndex')
      .groupBy('j.jcrYear')
      .orderBy('j.jcrYear', 'DESC')
      .getRawMany();
    return rows.map((r) => ({
      year: Number(r.year),
      journals: Number(r.journals),
      withIndex: Number(r.withIndex),
    }));
  }

  /** Un ISSN normalizado tiene 8 caracteres: 7 dígitos y un dígito o X. */
  private isIssn(value: string): boolean {
    return /^\d{7}[\dX]$/.test(value);
  }
}
