'use client';

import { useMemo, useState, useCallback } from 'react';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  Download,
  Trash2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { motion } from 'framer-motion';

const PAGE_SIZE = 50;

export function DataGrid() {
  const { processedData, headers, fileName, stats, resetData, setRawData, setProcessedData, setStats, addCleanupAction, addMessage } = useExcelCopilotStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const [hoveredRow, setHoveredRow] = useState<number | null>(null);

  const data = processedData || [];

  const filteredData = useMemo(() => {
    if (!searchTerm) return data;
    const lower = searchTerm.toLowerCase();
    return data.filter((row) =>
      Object.values(row).some((v) => String(v).toLowerCase().includes(lower))
    );
  }, [data, searchTerm]);

  const sortedData = useMemo(() => {
    if (!sortCol) return filteredData;
    return [...filteredData].sort((a, b) => {
      const aVal = a[sortCol];
      const bVal = b[sortCol];
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
      }
      return sortDir === 'asc'
        ? String(aVal).localeCompare(String(bVal))
        : String(bVal).localeCompare(String(aVal));
    });
  }, [filteredData, sortCol, sortDir]);

  const totalPages = Math.ceil(sortedData.length / PAGE_SIZE);
  const pageData = sortedData.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const handleSort = useCallback((col: string) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
    setPage(0);
  }, [sortCol]);

  const handleExport = useCallback(async (format: 'xlsx' | 'csv') => {
    const res = await fetch('/api/export-file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, headers, fileName: fileName || 'data', format }),
    });
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(fileName || 'data').replace(/\.[^.]+$/, '')}_cleaned.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      addCleanupAction({
        type: 'export',
        label: `Export as ${format.toUpperCase()}`,
        description: `Exported ${data.length} rows`,
        affectedRows: data.length,
      });
    }
  }, [data, headers, fileName, addCleanupAction]);

  const handleReset = useCallback(() => {
    resetData();
    addMessage('system', 'Dataset cleared. Upload a new file to start fresh.');
  }, [resetData, addMessage]);

  const handleRowClick = useCallback((rowIndex: number) => {
    const row = pageData[rowIndex];
    const info = Object.entries(row)
      .map(([k, v]) => `**${k}**: ${v}`)
      .join('\n');
    addMessage('user', `Show me details of row ${page * PAGE_SIZE + rowIndex + 1}`);
    addMessage('assistant', `**Row ${page * PAGE_SIZE + rowIndex + 1} details:**\n\n${info}`);
  }, [pageData, page, addMessage]);

  if (!data.length) return null;

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 p-3 border-b border-[oklch(0.25_0.03_250)]">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <FileSpreadsheet className="w-4 h-4 text-[oklch(0.75_0.18_195)] shrink-0" />
          <span className="text-sm font-medium text-white truncate">
            {fileName || 'Untitled'}
          </span>
          <span className="text-xs text-[oklch(0.55_0.10_195)] shrink-0">
            {stats?.totalRows.toLocaleString()} rows · {stats?.totalCols} cols
          </span>
        </div>

        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[oklch(0.50_0.01_250)]" />
          <input
            type="text"
            placeholder="Search..."
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setPage(0); }}
            className="h-8 pl-8 pr-3 text-sm rounded-lg bg-[oklch(0.16_0.02_250)] border border-[oklch(0.25_0.03_250)] text-white placeholder-[oklch(0.50_0.01_250)] focus:outline-none focus:border-[oklch(0.55_0.10_195)] focus:ring-1 focus:ring-[oklch(0.55_0.10_195/0.3)] w-40 md:w-56 transition-all"
          />
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => handleExport('xlsx')}
            className="h-8 px-3 text-xs font-medium rounded-lg bg-[oklch(0.75_0.18_195/0.1)] text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.75_0.18_195/0.2)] border border-[oklch(0.75_0.18_195/0.2)] transition-all flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> XLSX
          </button>
          <button
            onClick={() => handleExport('csv')}
            className="h-8 px-3 text-xs font-medium rounded-lg bg-[oklch(0.75_0.18_195/0.1)] text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.75_0.18_195/0.2)] border border-[oklch(0.75_0.18_195/0.2)] transition-all flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            onClick={handleReset}
            className="h-8 px-3 text-xs font-medium rounded-lg text-[oklch(0.60_0.01_250)] hover:text-[oklch(0.65_0.22_25)] hover:bg-[oklch(0.65_0.22_25/0.1)] transition-all flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-auto scrollbar-thin">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10">
            <tr className="bg-[oklch(0.10_0.015_250)]">
              <th className="w-12 px-2 py-2.5 text-xs font-semibold text-[oklch(0.50_0.01_250)] border-b border-r border-[oklch(0.25_0.03_250)]">
                #
              </th>
              {headers.map((header) => (
                <th
                  key={header}
                  onClick={() => handleSort(header)}
                  className="px-3 py-2.5 text-xs font-semibold text-[oklch(0.70_0.02_250)] text-left border-b border-r border-[oklch(0.25_0.03_250)] cursor-pointer hover:text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.75_0.18_195/0.05)] transition-colors select-none whitespace-nowrap"
                >
                  <div className="flex items-center gap-1.5">
                    {header}
                    {sortCol === header ? (
                      sortDir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-30" />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageData.map((row, rowIndex) => (
              <motion.tr
                key={page * PAGE_SIZE + rowIndex}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: rowIndex * 0.01, duration: 0.15 }}
                onMouseEnter={() => setHoveredRow(rowIndex)}
                onMouseLeave={() => setHoveredRow(null)}
                onClick={() => handleRowClick(rowIndex)}
                className={`cursor-pointer transition-colors ${
                  hoveredRow === rowIndex
                    ? 'bg-[oklch(0.75_0.18_195/0.06)]'
                    : rowIndex % 2 === 0
                    ? 'bg-transparent'
                    : 'bg-[oklch(0.14_0.02_250/0.3)]'
                }`}
              >
                <td className="px-2 py-1.5 text-xs text-[oklch(0.45_0.01_250)] border-r border-[oklch(0.20_0.02_250)] font-mono">
                  {page * PAGE_SIZE + rowIndex + 1}
                </td>
                {headers.map((header) => {
                  const val = row[header];
                  const isEmpty = val === null || val === undefined || val === '';
                  return (
                    <td
                      key={header}
                      className={`px-3 py-1.5 text-xs border-r border-[oklch(0.20_0.02_250)] max-w-[200px] truncate ${
                        isEmpty
                          ? 'text-[oklch(0.35_0.02_250)] italic'
                          : 'text-[oklch(0.85_0.01_250)]'
                      }`}
                      title={String(val)}
                    >
                      {isEmpty ? 'null' : String(val)}
                    </td>
                  );
                })}
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between px-4 py-2 border-t border-[oklch(0.25_0.03_250)] bg-[oklch(0.10_0.015_250)]">
        <span className="text-xs text-[oklch(0.50_0.01_250)]">
          Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, sortedData.length)} of {sortedData.length}
          {searchTerm && ` (filtered from ${data.length})`}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setPage(0)}
            disabled={page === 0}
            className="h-7 px-2 text-xs rounded border border-[oklch(0.25_0.03_250)] text-[oklch(0.60_0.01_250)] hover:text-white hover:border-[oklch(0.55_0.10_195)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          >
            First
          </button>
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="h-7 w-7 flex items-center justify-center rounded border border-[oklch(0.25_0.03_250)] text-[oklch(0.60_0.01_250)] hover:text-white hover:border-[oklch(0.55_0.10_195)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs text-white font-medium px-2">
            {page + 1} / {totalPages || 1}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
            className="h-7 w-7 flex items-center justify-center rounded border border-[oklch(0.25_0.03_250)] text-[oklch(0.60_0.01_250)] hover:text-white hover:border-[oklch(0.55_0.10_195)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setPage(totalPages - 1)}
            disabled={page >= totalPages - 1}
            className="h-7 px-2 text-xs rounded border border-[oklch(0.25_0.03_250)] text-[oklch(0.60_0.01_250)] hover:text-white hover:border-[oklch(0.55_0.10_195)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          >
            Last
          </button>
        </div>
      </div>
    </div>
  );
}
