import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

export async function POST(request: NextRequest) {
  try {
    const { prompt, data, headers, sheetName } = (await request.json()) as {
      prompt: string;
      data: Record<string, unknown>[];
      headers: string[];
      sheetName?: string;
    };

    if (!data || !Array.isArray(data) || data.length === 0) {
      return NextResponse.json({ error: 'No data to export' }, { status: 400 });
    }

    const name = sheetName || generateSheetName(prompt);
    const worksheet = XLSX.utils.json_to_sheet(data, { header: headers });

    // Auto-size columns
    if (headers.length > 0) {
      worksheet['!cols'] = headers.map((h) => {
        let maxLen = h.length;
        for (const row of data) {
          const val = String(row[h] ?? '');
          if (val.length > maxLen) maxLen = val.length;
        }
        return { wch: Math.min(maxLen + 2, 50) };
      });
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, name);

    const buffer = Buffer.from(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }));
    const fileName = `${name.replace(/[^a-zA-Z0-9_\- ]/g, '_').replace(/_+/g, '_').trim()}.xlsx`;

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });
  } catch (error) {
    console.error('Create Excel error:', error);
    return NextResponse.json({ error: 'Failed to create Excel file' }, { status: 500 });
  }
}

function generateSheetName(prompt: string): string {
  const words = prompt
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  return words.join(' ') || 'Generated Data';
}
