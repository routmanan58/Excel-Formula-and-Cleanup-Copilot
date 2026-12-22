import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MAX_ROWS = 50_000;
const MAX_COLUMNS = 200;
const MAX_CELLS = 1_000_000;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'File must be non-empty and no larger than 4 MB.' }, { status: 413 });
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
    if (!worksheet) {
      return NextResponse.json({ error: 'The workbook does not contain a readable worksheet.' }, { status: 400 });
    }

    // Get raw 2D array to detect header rows
    const rawArray: unknown[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    if (rawArray.length === 0) {
      return NextResponse.json({ error: 'The spreadsheet appears to be empty.' }, { status: 400 });
    }
    const columnCount = rawArray.reduce((max, row) => Math.max(max, row.length), 0);
    if (rawArray.length > MAX_ROWS || columnCount > MAX_COLUMNS || rawArray.length * columnCount > MAX_CELLS) {
      return NextResponse.json({ error: 'Spreadsheet exceeds the supported limit of 50,000 rows, 200 columns, and 1,000,000 cells.' }, { status: 413 });
    }

    // Smart header detection: find the best header row
    const headerRowIndex = detectHeaderRow(rawArray);
    
    // Use the detected header row as column names
    const headerRow = rawArray[headerRowIndex] as (string | number)[];
    const headers = headerRow.map((h, i) => {
      const val = String(h).trim();
      return val && val !== 'undefined' && val !== 'null' && val !== '' 
        ? val 
        : `Column_${i + 1}`;
    });

    // Build data from rows AFTER the header row
    const dataRows = rawArray.slice(headerRowIndex + 1);
    const jsonData: Record<string, unknown>[] = [];

    for (const row of dataRows) {
 // skip completely empty rows
      if ((row as unknown[]).every((cell) => cell === null || cell === undefined || cell === '')) {
        continue;
      }
      const record: Record<string, unknown> = {};
      for (let i = 0; i < headers.length; i++) {
        record[headers[i]] = (row as unknown[])[i] ?? '';
      }
      jsonData.push(record);
    }

    // If smart detection skipped rows, include that info
    const skippedRows = headerRowIndex;

    const stats = computeStats(jsonData, headers);

    return NextResponse.json({
      data: jsonData,
      headers,
      stats,
      sheetName,
      sheetCount: workbook.SheetNames.length,
      allSheetNames: workbook.SheetNames,
      headerRowIndex,
      skippedRows,
      totalRawRows: rawArray.length,
    });
  } catch (error) {
    console.error('File processing error:', error);
    return NextResponse.json(
      { error: 'Failed to process file. Please ensure it is a valid spreadsheet.' },
      { status: 500 }
    );
  }
}

/**
 * Detects the most likely header row in a 2D array.
 * 
 * Strategy:
 * 1. Score each row based on how many non-empty, non-numeric string cells it has
 * 2. Prefer rows that look like headers (text-heavy, no all-numeric values)
 * 3. Skip rows that are mostly empty or look like merged title cells
 */
function detectHeaderRow(rows: unknown[][]): number {
  if (rows.length === 0) return 0;

  const maxCols = Math.max(...rows.slice(0, 10).map((r) => (r as unknown[]).length));

  let bestRow = 0;
  let bestScore = -1;

  // Only scan the first 20 rows for header detection
  const scanLimit = Math.min(rows.length, 20);

  for (let i = 0; i < scanLimit; i++) {
    const row = rows[i] as unknown[];
    const rowLen = row.length;
    if (rowLen === 0) continue;

    let nonEmpty = 0;
    let textCells = 0;
    let numericCells = 0;
    let shortText = 0; // short text like headers tend to be

    for (let j = 0; j < rowLen; j++) {
      const cell = row[j];
      if (cell === null || cell === undefined || cell === '') continue;
      nonEmpty++;

      if (typeof cell === 'number') {
        numericCells++;
      } else if (typeof cell === 'string') {
        const trimmed = cell.trim();
        if (trimmed.length > 0 && isNaN(Number(trimmed))) {
          textCells++;
          if (trimmed.length <= 50) shortText++;
        }
      }
    }

    if (nonEmpty === 0) continue;

    // A good header row has:
    // - High text-to-total ratio (mostly text, few numbers)
    // - Not too many non-empty cells (title rows often span few cols)
    // - Short text values (headers are usually concise)
    // - Good fill rate (most columns have a header)
    
    const fillRate = nonEmpty / Math.max(rowLen, maxCols);
    const textRatio = textCells / nonEmpty;
    const shortTextRatio = shortText / Math.max(nonEmpty, 1);
    
    // Penalize rows that are mostly numeric (likely data, not headers)
    const numericPenalty = numericCells / Math.max(nonEmpty, 1);
    
    // Penalize rows with very long text (likely titles/descriptions, not headers)
    const longTextCells = nonEmpty - shortText;
    const longTextPenalty = longTextCells / Math.max(nonEmpty, 1);

    // Scoring formula
    let score = 0;
    score += textRatio * 40;           // High text ratio is good
    score += shortTextRatio * 25;      // Short text is header-like
    score += fillRate * 20;            // Good fill rate
    score -= numericPenalty * 30;      // Numeric cells reduce score
    score -= longTextPenalty * 15;     // Long text reduces score
    
    // Bonus: if fillRate > 0.7 and textRatio > 0.8, this is very likely a header
    if (fillRate > 0.7 && textRatio > 0.8) score += 10;
    
    // Small bonus for having exactly the max number of columns filled
    if (nonEmpty >= maxCols * 0.8) score += 5;

    if (score > bestScore) {
      bestScore = score;
      bestRow = i;
    }
  }

  return bestRow;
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
    if (typeof v === 'number') {
      numCount++;
    } else if (typeof v === 'string') {
      const trimmed = v.trim();
      if (trimmed !== '' && !isNaN(Number(trimmed))) {
        numCount++;
      }
      if (trimmed.length > 6 && !isNaN(Date.parse(trimmed))) {
        dateCount++;
      }
      if (['true', 'false', 'yes', 'no'].includes(trimmed.toLowerCase())) {
        boolCount++;
      }
    }
  }

  const threshold = nonEmpty.length * 0.7;
  if (numCount >= threshold) return 'number';
  if (dateCount >= threshold) return 'date';
  if (boolCount >= threshold) return 'boolean';
  if (numCount > 0 && dateCount > 0) return 'mixed';
  return 'string';
}
