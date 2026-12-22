import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

const MAX_BODY_BYTES = 6 * 1024 * 1024;
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_ROWS = 50_000;
const MAX_COLUMNS = 200;
const MAX_CELLS = 1_000_000;

export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, 'utf8') > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'Request exceeds the 6 MB limit.' }, { status: 413 });
    }
    const { fileBuffer, headerRowIndex } = JSON.parse(body) as {
      fileBuffer?: number[];
      headerRowIndex?: number;
    };

    if (!Array.isArray(fileBuffer) || !Number.isInteger(headerRowIndex) || headerRowIndex! < 0) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    if (fileBuffer.length === 0 || fileBuffer.length > MAX_FILE_BYTES || fileBuffer.some((byte) => !Number.isInteger(byte) || byte < 0 || byte > 255)) {
      return NextResponse.json({ error: 'Invalid file buffer or file exceeds the 4 MB limit.' }, { status: 400 });
    }
    const buffer = Buffer.from(fileBuffer);
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) {
      return NextResponse.json({ error: 'The workbook does not contain a readable worksheet.' }, { status: 400 });
    }

    const rawArray: unknown[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    if (rawArray.length === 0 || headerRowIndex! >= rawArray.length) {
      return NextResponse.json({ error: 'Invalid header row index.' }, { status: 400 });
    }
    const columnCount = rawArray.reduce((max, row) => Math.max(max, row.length), 0);
    if (rawArray.length > MAX_ROWS || columnCount > MAX_COLUMNS || rawArray.length * columnCount > MAX_CELLS) {
      return NextResponse.json({ error: 'Spreadsheet exceeds the supported row, column, or cell limit.' }, { status: 413 });
    }

    const headerRow = rawArray[headerRowIndex!] as (string | number)[];
    const headers = headerRow.map((h, i) => {
      const val = String(h).trim();
      return val && val !== 'undefined' && val !== 'null' && val !== '' 
        ? val 
        : `Column_${i + 1}`;
    });

    const dataRows = rawArray.slice(headerRowIndex! + 1);
    const jsonData: Record<string, unknown>[] = [];

    for (const row of dataRows) {
      if ((row as unknown[]).every((cell) => cell === null || cell === undefined || cell === '')) {
        continue;
      }
      const record: Record<string, unknown> = {};
      for (let i = 0; i < headers.length; i++) {
        record[headers[i]] = (row as unknown[])[i] ?? '';
      }
      jsonData.push(record);
    }

    const stats = computeStats(jsonData, headers);

    return NextResponse.json({
      data: jsonData,
      headers,
      stats,
      headerRowIndex,
      totalRawRows: rawArray.length,
    });
  } catch (error) {
    console.error('Reprocess error:', error);
    return NextResponse.json({ error: 'Failed to reprocess file.' }, { status: 500 });
  }
}

function computeStats(data: Record<string, unknown>[], headers: string[]) {
  const totalRows = data.length;
  const totalCols = headers.length;
  const totalCells = totalRows * totalCols;
  let missingCells = 0;

  const columns = headers.map((header) => {
    const values = data.map((row) => row[header]);
    const nonNull = values.filter((v) => v !== null && v !== undefined && v !== '').length;
    const nullCount = totalRows - nonNull;
    missingCells += nullCount;

    const type = detectColumnType(values);
    const unique = new Set(values.filter((v) => v !== null && v !== undefined && v !== '').map(String)).size;
    const sampleValues = values
      .filter((v) => v !== null && v !== undefined && v !== '')
      .slice(0, 3)
      .map(String);

    return { name: header, type, nonNull, nullCount, unique, sampleValues };
  });

  const rowStrings = data.map((row) => JSON.stringify(row));
  const uniqueRows = new Set(rowStrings);
  const duplicateRows = totalRows - uniqueRows.size;

  return { totalRows, totalCols, totalCells, missingCells, duplicateRows, columns };
}

function detectColumnType(values: unknown[]): string {
  const nonEmpty = values.filter((v) => v !== null && v !== undefined && v !== '');
  if (nonEmpty.length === 0) return 'empty';

  let numCount = 0;
  let dateCount = 0;
  let boolCount = 0;

  for (const v of nonEmpty) {
    if (typeof v === 'number') { numCount++; }
    else if (typeof v === 'string') {
      const trimmed = v.trim();
      if (trimmed !== '' && !isNaN(Number(trimmed))) numCount++;
      if (trimmed.length > 6 && !isNaN(Date.parse(trimmed))) dateCount++;
      if (['true', 'false', 'yes', 'no'].includes(trimmed.toLowerCase())) boolCount++;
    }
  }

  const threshold = nonEmpty.length * 0.7;
  if (numCount >= threshold) return 'number';
  if (dateCount >= threshold) return 'date';
  if (boolCount >= threshold) return 'boolean';
  if (numCount > 0 && dateCount > 0) return 'mixed';
  return 'string';
}
