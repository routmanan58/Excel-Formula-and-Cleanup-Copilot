import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const ext = file.name.split('.').pop()?.toLowerCase();
    const allowed = ['xlsx', 'xls', 'csv'];
    if (!allowed.includes(ext || '')) {
      return NextResponse.json(
        { error: 'Invalid file type. Please upload .xlsx, .xls, or .csv files.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
    const headers = jsonData.length > 0 ? Object.keys(jsonData[0]) : [];

    const stats = computeStats(jsonData, headers);

    return NextResponse.json({
      data: jsonData,
      headers,
      stats,
      sheetName,
      sheetCount: workbook.SheetNames.length,
      allSheetNames: workbook.SheetNames,
    });
  } catch (error) {
    console.error('File processing error:', error);
    return NextResponse.json(
      { error: 'Failed to process file. Please ensure it is a valid spreadsheet.' },
      { status: 500 }
    );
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
    const unique = new Set(values.filter((v) => v !== null && v !== undefined && v !== '')).size;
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
    if (typeof v === 'number' || (typeof v === 'string' && !isNaN(Number(v)) && v.trim() !== '')) {
      numCount++;
    }
    if (v instanceof Date || (typeof v === 'string' && !isNaN(Date.parse(v)) && v.length > 6)) {
      dateCount++;
    }
    if (typeof v === 'boolean' || (typeof v === 'string' && ['true', 'false', 'yes', 'no'].includes(v.toLowerCase()))) {
      boolCount++;
    }
  }

  const threshold = nonEmpty.length * 0.7;
  if (numCount >= threshold) return 'number';
  if (dateCount >= threshold) return 'date';
  if (boolCount >= threshold) return 'boolean';
  if (numCount > 0 && dateCount > 0) return 'mixed';
  return 'string';
}
