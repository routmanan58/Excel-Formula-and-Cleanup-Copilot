import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

export async function POST(request: NextRequest) {
  try {
    const { fileBuffer, headerRowIndex } = (await request.json()) as {
      fileBuffer: number[];
      headerRowIndex: number;
    };

    if (!fileBuffer || headerRowIndex === undefined) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    const buffer = Buffer.from(fileBuffer);
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    const rawArray: unknown[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    if (rawArray.length === 0 || headerRowIndex >= rawArray.length) {
      return NextResponse.json({ error: 'Invalid header row index.' }, { status: 400 });
    }

    const headerRow = rawArray[headerRowIndex] as (string | number)[];
    const headers = headerRow.map((h, i) => {
      const val = String(h).trim();
      return val && val !== 'undefined' && val !== 'null' && val !== '' 
        ? val 
        : `Column_${i + 1}`;
    });

    const dataRows = rawArray.slice(headerRowIndex + 1);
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
