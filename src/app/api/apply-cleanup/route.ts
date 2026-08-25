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

      case 'remove_duplicates': {
        const seen = new Set<string>();
        result = data.filter((row) => {
          const key = JSON.stringify(row);
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        affectedRows = data.length - result.length;
        break;
      }

      case 'remove_empty_rows':
        result = data.filter((row) =>
          Object.values(row).some((v) => v !== null && v !== undefined && v !== '')
        );
        affectedRows = data.length - result.length;
        break;

      case 'fill_empty_mean': {
        const col = options.column as string;
        const numValues = data.map((r) => Number(r[col])).filter((n) => !isNaN(n));
        const mean = numValues.length > 0 ? numValues.reduce((a, b) => a + b, 0) / numValues.length : 0;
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

      case 'standardize_formats': {
        result = data.map((row) => {
          const newRow = { ...row };
          for (const key of Object.keys(newRow)) {
            const val = newRow[key];
            if (typeof val === 'string') {
              const currencyClean = val.replace(/[$€£¥,]/g, '').trim();
              const asNum = Number(currencyClean);
              if (currencyClean !== '' && !isNaN(asNum) && /[$€£¥,\d]/.test(val)) {
                newRow[key] = asNum;
                affectedRows++;
              }
              const pctMatch = val.match(/^([\d.]+)%$/);
              if (pctMatch) {
                newRow[key] = Number(pctMatch[1]) / 100;
                affectedRows++;
              }
            }
          }
          return newRow;
        });
        break;
      }

      case 'normalize_text': {
        result = data.map((row) => {
          const newRow = { ...row };
          let changed = false;
          for (const key of Object.keys(newRow)) {
            if (typeof newRow[key] === 'string') {
              const original = newRow[key] as string;
              const normalized = original.trim().replace(/\s+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
              if (normalized !== original) {
                newRow[key] = normalized;
                changed = true;
              }
            }
          }
          if (changed) affectedRows++;
          return newRow;
        });
        break;
      }

      case 'fix_dates': {
        result = data.map((row) => {
          const newRow = { ...row };
          for (const key of Object.keys(newRow)) {
            const val = newRow[key];
            if (typeof val === 'string') {
              const trimmed = (val as string).trim();
              const dmyMatch = trimmed.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})$/);
              if (dmyMatch) {
                const d = dmyMatch[1], m = dmyMatch[2], y = dmyMatch[3];
                const fullY = y.length === 2 ? (parseInt(y) > 50 ? '19' + y : '20' + y) : y;
                newRow[key] = fullY + '-' + m.padStart(2, '0') + '-' + d.padStart(2, '0');
                affectedRows++;
              }
            }
          }
          return newRow;
        });
        break;
      }

      case 'detect_outliers': {
        result = [...data];
        const numericCols = Object.keys(data[0] || {}).filter(k => typeof data[0][k] === 'number');
        for (const col of numericCols) {
          const values = data.map(r => Number(r[col])).filter(n => !isNaN(n)).sort((a, b) => a - b);
          if (values.length < 4) continue;
          const q1 = values[Math.floor(values.length * 0.25)];
          const q3 = values[Math.floor(values.length * 0.75)];
          const iqr = q3 - q1;
          const lower = q1 - 1.5 * iqr;
          const upper = q3 + 1.5 * iqr;
          result = result.map((row) => {
            const v = Number(row[col]);
            if (!isNaN(v) && (v < lower || v > upper)) {
              affectedRows++;
              return { ...row, [col]: '[OUTLIER: ' + v + ']' };
            }
            return row;
          });
        }
        break;
      }

      default:
        return NextResponse.json({ error: 'Unknown operation: ' + operation }, { status: 400 });
    }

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
