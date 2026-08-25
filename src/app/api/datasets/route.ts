import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import * as fs from 'fs';
import * as path from 'path';

// Dataset definitions
const DATASETS_DIR = path.join(process.cwd(), 'datasets');

interface DatasetMeta {
  id: string;
  name: string;
  description: string;
  fileName: string;
  rows: number;
  cols: number;
  size: string;
  category: string;
}

function getDatasetInfo(): DatasetMeta[] {
  const infos: DatasetMeta[] = [];
  if (!fs.existsSync(DATASETS_DIR)) return infos;

  const files = fs.readdirSync(DATASETS_DIR).filter(f => /\.(xlsx|xls|csv)$/i.test(f));
  for (const file of files) {
    try {
      const filePath = path.join(DATASETS_DIR, file);
      const fileStat = fs.statSync(filePath);
      const ext = path.extname(file).toLowerCase();
      let workbook: XLSX.WorkBook;

      if (ext === '.csv') {
        const csvContent = fs.readFileSync(filePath, 'utf-8');
        workbook = XLSX.read(csvContent, { type: 'string' });
      } else {
        const buffer = fs.readFileSync(filePath);
        workbook = XLSX.read(buffer, { type: 'buffer' });
      }

      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      const headers = jsonData.length > 0 ? Object.keys(jsonData[0]) : [];
      const baseName = path.basename(file, ext);

      const sizeKB = fileStat.size / 1024;
      const sizeStr = sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${Math.round(sizeKB)} KB`;

      infos.push({
        id: baseName.toLowerCase().replace(/\s+/g, '-'),
        name: baseName,
        description: getDatasetDescription(baseName),
        fileName: file,
        rows: jsonData.length,
        cols: headers.length,
        size: sizeStr,
        category: getDatasetCategory(baseName),
      });
    } catch (err) {
      console.error(`Error reading dataset ${file}:`, err);
    }
  }
  return infos;
}

function getDatasetDescription(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('cola')) return 'Coca-Cola financial and sales performance data with quarterly revenue, units sold, and regional breakdown';
  if (lower.includes('sales')) return 'Sales transaction data with customer details, products, and revenue metrics';
  if (lower.includes('employee') || lower.includes('hr')) return 'Employee records with department, salary, performance, and demographic data';
  if (lower.includes('inventory')) return 'Product inventory with stock levels, reorder points, and supplier information';
  if (lower.includes('financial') || lower.includes('finance')) return 'Financial statements with revenue, expenses, profits, and balance sheet items';
  if (lower.includes('customer')) return 'Customer data with purchase history, segmentation, and engagement metrics';
  if (lower.includes('marketing')) return 'Marketing campaign performance with channels, spend, conversions, and ROI';
  return 'Structured dataset ready for analysis, cleaning, and visualization';
}

function getDatasetCategory(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('cola') || lower.includes('sales') || lower.includes('revenue')) return 'Financial';
  if (lower.includes('employee') || lower.includes('hr')) return 'HR';
  if (lower.includes('inventory') || lower.includes('product')) return 'Operations';
  if (lower.includes('customer')) return 'CRM';
  if (lower.includes('marketing')) return 'Marketing';
  return 'General';
}

// GET /api/datasets - List all available datasets
export async function GET() {
  const datasets = getDatasetInfo();
  return NextResponse.json({ datasets });
}

// POST /api/datasets - Load a specific dataset for processing
export async function POST(request: globalThis.Request) {
  try {
    const { datasetId } = (await request.json()) as { datasetId: string };

    if (!datasetId) {
      return NextResponse.json({ error: 'Dataset ID is required' }, { status: 400 });
    }

    const datasets = getDatasetInfo();
    const dataset = datasets.find(d => d.id === datasetId);
    if (!dataset) {
      return NextResponse.json({ error: 'Dataset not found' }, { status: 404 });
    }

    const filePath = path.join(DATASETS_DIR, dataset.fileName);
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: 'Dataset file not found' }, { status: 404 });
    }

    const ext = path.extname(dataset.fileName).toLowerCase();
    let workbook: XLSX.WorkBook;

    if (ext === '.csv') {
      const csvContent = fs.readFileSync(filePath, 'utf-8');
      workbook = XLSX.read(csvContent, { type: 'string' });
    } else {
      const buffer = fs.readFileSync(filePath);
      workbook = XLSX.read(buffer, { type: 'buffer' });
    }

    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
    const headers = jsonData.length > 0 ? Object.keys(jsonData[0]) : [];

    // Compute stats
    const totalRows = jsonData.length;
    const totalCols = headers.length;
    const totalCells = totalRows * totalCols;
    let missingCells = 0;

    const columns = headers.map(h => {
      const values = jsonData.map(r => r[h]);
      const nonNull = values.filter(v => v !== null && v !== undefined && v !== '').length;
      const nullCount = totalRows - nonNull;
      missingCells += nullCount;
      const unique = new Set(values.map(v => String(v))).size;
      const numericValues = values.filter(v => typeof v === 'number' || (!isNaN(Number(v)) && String(v).trim() !== ''));
      let type: string = 'string';
      if (numericValues.length > totalRows * 0.8) type = 'number';
      else if (nonNull > 0) {
        const sampleStr = String(values.find(v => v !== null && v !== undefined && v !== '') || '');
        if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(sampleStr) || /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(sampleStr)) type = 'date';
      }
      return {
        name: h,
        type,
        nonNull,
        nullCount,
        unique,
        sampleValues: values.slice(0, 5).map(v => String(v ?? '')),
      };
    });

    // Check duplicate rows
    const rowStrings = jsonData.map(r => JSON.stringify(r));
    const uniqueRows = new Set(rowStrings);
    const duplicateRows = totalRows - uniqueRows.size;

    const stats = { totalRows, totalCols, totalCells, missingCells, duplicateRows, columns };

    return NextResponse.json({
      data: jsonData,
      headers,
      stats,
      fileName: dataset.fileName,
      sheetName,
    });
  } catch (error) {
    console.error('Dataset load error:', error);
    return NextResponse.json({ error: 'Failed to load dataset' }, { status: 500 });
  }
}
