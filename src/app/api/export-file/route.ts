import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

export async function POST(request: NextRequest) {
  try {
    const { data, headers, fileName, format } = (await request.json()) as {
      data: Record<string, unknown>[];
      headers: string[];
      fileName: string;
      format: 'xlsx' | 'csv';
    };

    const worksheet = XLSX.utils.json_to_sheet(data, { header: headers });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Cleaned Data');

    let buffer: Buffer;
    let mimeType: string;
    let ext: string;

    if (format === 'csv') {
      buffer = Buffer.from(XLSX.utils.sheet_to_csv(worksheet));
      mimeType = 'text/csv';
      ext = 'csv';
    } else {
      buffer = Buffer.from(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }));
      mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      ext = 'xlsx';
    }

    const baseName = fileName.replace(/\.[^.]+$/, '');
    const outputName = `${baseName}_cleaned.${ext}`;

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': mimeType,
        'Content-Disposition': `attachment; filename="${outputName}"`,
      },
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json({ error: 'Failed to export file' }, { status: 500 });
  }
}
