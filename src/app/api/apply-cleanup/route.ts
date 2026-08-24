import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { data, operation, options } = (await request.json()) as {
      data: Record<string, unknown>[];
      operation: string;
      options: Record<string, unknown>;
    };

    let result: Record<string, unknown>[];
    let affectedRows = 0;

    switch (operation) {
      case 'trim_whitespace':
        result = data.map((row) => {
          const newRow = { ...row };
          for (const key of Object.keys(newRow)) {
            if (typeof newRow[key] === 'string') {
              const trimmed = (newRow[key] as string).trim().replace(/\s+/g, ' ');
              if (trimmed !== newRow[key]) affectedRows++;
              newRow[key] = trimmed;
            }
          }
          return newRow;
        });
        break;

      case 'uppercase':
        result = applyTextTransform(data, (s) => s.toUpperCase(), (options.column as string) || null);
        affectedRows = result.length;
        break;

      case 'lowercase':
        result = applyTextTransform(data, (s) => s.toLowerCase(), (options.column as string) || null);
        affectedRows = result.length;
        break;

      case 'titlecase':
        result = applyTextTransform(data, (s) => s.replace(/\b\w/g, (c) => c.toUpperCase()), (options.column as string) || null);
        affectedRows = result.length;
        break;

      case 'remove_duplicates':
        const seen = new Set<string>();
        result = data.filter((row) => {
          const key = JSON.stringify(row);
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        affectedRows = data.length - result.length;
        break;

      case 'remove_empty_rows':
        result = data.filter((row) => {
          return Object.values(row).some((v) => v !== null && v !== undefined && v !== '');
        });
        affectedRows = data.length - result.length;
        break;

      case 'fill_empty_mean': {
        const col = options.column as string;
        const numValues = data.map((r) => Number(r[col])).filter((n) => !isNaN(n));
        const mean = numValues.reduce((a, b) => a + b, 0) / numValues.length;
        result = data.map((row) => {
          if (row[col] === null || row[col] === undefined || row[col] === '') {
            affectedRows++;
            return { ...row, [col]: Math.round(mean * 100) / 100 };
          }
          return row;
        });
        break;
      }

      case 'fill_empty_median': {
        const col = options.column as string;
        const numValues = data.map((r) => Number(r[col])).filter((n) => !isNaN(n)).sort((a, b) => a - b);
        const mid = Math.floor(numValues.length / 2);
        const median = numValues.length % 2 !== 0 ? numValues[mid] : (numValues[mid - 1] + numValues[mid]) / 2;
        result = data.map((row) => {
          if (row[col] === null || row[col] === undefined || row[col] === '') {
            affectedRows++;
            return { ...row, [col]: Math.round(median * 100) / 100 };
          }
          return row;
        });
        break;
      }

      case 'fill_empty_zero': {
        const col = options.column as string;
        result = data.map((row) => {
          if (row[col] === null || row[col] === undefined || row[col] === '') {
            affectedRows++;
            return { ...row, [col]: 0 };
          }
          return row;
        });
        break;
      }

      case 'fill_empty_forward': {
        const col = options.column as string;
        let lastVal: unknown = '';
        result = data.map((row) => {
          if (row[col] !== null && row[col] !== undefined && row[col] !== '') {
            lastVal = row[col];
            return row;
          }
          affectedRows++;
          return { ...row, [col]: lastVal };
        });
        break;
      }

      case 'remove_non_printable':
        result = applyTextTransform(data, (s) => s.replace(/[\x00-\x1F\x7F-\x9F]/g, ''), (options.column as string) || null);
        affectedRows = result.length;
        break;

      default:
        return NextResponse.json({ error: `Unknown operation: ${operation}` }, { status: 400 });
    }

    // Recompute headers from result
    const headers = result.length > 0 ? Object.keys(result[0]) : [];

    return NextResponse.json({ data: result, headers, affectedRows });
  } catch (error) {
    console.error('Cleanup error:', error);
    return NextResponse.json({ error: 'Failed to apply cleanup operation' }, { status: 500 });
  }
}

function applyTextTransform(
  data: Record<string, unknown>[],
  transform: (s: string) => string,
  column: string | null
): Record<string, unknown>[] {
  return data.map((row) => {
    if (column) {
      if (typeof row[column] === 'string') {
        return { ...row, [column]: transform(row[column] as string) };
      }
      return row;
    }
    const newRow = { ...row };
    for (const key of Object.keys(newRow)) {
      if (typeof newRow[key] === 'string') {
        newRow[key] = transform(newRow[key] as string);
      }
    }
    return newRow;
  });
}
