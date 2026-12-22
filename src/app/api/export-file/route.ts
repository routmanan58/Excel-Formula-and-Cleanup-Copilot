import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

const MAX_BODY_BYTES = 4 * 1024 * 1024;
const MAX_ROWS = 50_000;
const MAX_COLUMNS = 200;
const MAX_CELLS = 1_000_000;

export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, 'utf8') > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'Export data exceeds the 4 MB request limit.' }, { status: 413 });
    }

    const payload = JSON.parse(body) as {
      data?: Record<string, unknown>[];
      headers?: string[];
      fileName?: string;
      format?: 'xlsx' | 'csv';
    };

    const { data, headers, fileName, format } = payload;
    if (!Array.isArray(data) || !Array.isArray(headers) || headers.length === 0 ||
        typeof fileName !== 'string' || !['xlsx', 'csv'].includes(format ?? '')) {
      return NextResponse.json({ error: 'Invalid export request.' }, { status: 400 });
    }

    if (data.length > MAX_ROWS || headers.length > MAX_COLUMNS || data.length * headers.length > MAX_CELLS) {
      return NextResponse.json({ error: 'Export exceeds the supported row, column, or cell limit.' }, { status: 413 });
    }
    if (headers.some((header) => typeof header !== 'string' || header.length > 200)) {
      return NextResponse.json({ error: 'Invalid column headers.' }, { status: 400 });
    }

    const worksheet = XLSX.utils.json_to_sheet(data, { header: headers });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Cleaned Data');

    let buffer: Buffer;
    let mimeType: string;
    let ext: string;

    if (format === 'csv') {
      buffer = Buffer.from(XLSX.utils.sheet_to_csv(worksheet));
      mimeType = 'text/csv; charset=utf-8';
      ext = 'csv';
    } else {
      buffer = Buffer.from(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }));
      mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      ext = 'xlsx';
    }

    const safeBaseName = fileName
      .replace(/\\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 80) || 'spreadsheet';
    const outputName = `${safeBaseName}_cleaned.${ext}`;

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': mimeType,
        'Content-Disposition': `attachment; filename="${outputName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json({ error: 'Failed to export file' }, { status: 400 });
  }
}
