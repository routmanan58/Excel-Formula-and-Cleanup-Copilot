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
  Rows3,
  X,
  Check,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { motion, AnimatePresence } from 'framer-motion';

const PAGE_SIZE = 50;

export function DataGrid() {
  const {
    processedData,
    headers,
    fileName,
    stats,
    resetData,
    setRawData,
    setProcessedData,
    setStats,
    addCleanupAction,
    addMessage,
    fileBuffer,
    headerRowIndex,
    totalRawRows,
    setHeaderRowIndex,
    setTotalRawRows,
    setProcessing,
  } = useExcelCopilotStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const [hoveredRow, setHoveredRow] = useState<number | null>(null);
  const [showHeaderPicker, setShowHeaderPicker] = useState(false);
  const [headerInput, setHeaderInput] = useState('1');
  const [isReprocessing, setIsReprocessing] = useState(false);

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
      addCleanupAction({ type: 'export', label: `Export as ${format.toUpperCase()}`, description: `Exported ${data.length} rows`, affectedRows: data.length });
    }
  }, [data, headers, fileName, addCleanupAction]);

  const handleReset = useCallback(() => {
    resetData();
    addMessage('system', 'Dataset cleared. Upload a new file to start fresh.');
  }, [resetData, addMessage]);

  const handleRowClick = useCallback((rowIndex: number) => {
    const row = pageData[rowIndex];
    const info = Object.entries(row)
      .map(([k, v]) => `**${k}**: ${v === '' || v === null || v === undefined ? '_(empty)_' : v}`)
      .join('\n');
    addMessage('user', `Show me details of row ${page * PAGE_SIZE + rowIndex + 1}`);
    addMessage('assistant', `**Row ${page * PAGE_SIZE + rowIndex + 1} details:**\n\n${info}`);
  }, [pageData, page, addMessage]);

  const handleSetHeaderRow = useCallback(async () => {
    if (!fileBuffer) return;
    const idx = parseInt(headerInput, 10) - 1; // convert 1-based to 0-based
    if (isNaN(idx) || idx < 0) return;

    setIsReprocessing(true);
    setProcessing(true);
    try {
      const res = await fetch('/api/reprocess-headers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileBuffer, headerRowIndex: idx }),
      });
      if (!res.ok) {
        addMessage('system', `Error: Failed to reprocess. Check that row ${parseInt(headerInput, 10)} exists.`);
        return;
      }
      const result = await res.json();
      setRawData(result.data, result.headers);
      setProcessedData(result.data);
      setStats(result.stats);
      setHeaderRowIndex(result.headerRowIndex);
      setShowHeaderPicker(false);
      addMessage('system', `Header row set to **row ${parseInt(headerInput, 10)}**. Now using columns: ${result.headers.slice(0, 6).map(h => `\`${h}\``).join(', ')}${result.headers.length > 6 ? '...' : ''}`);
    } catch {
      addMessage('system', 'Failed to reprocess file. Please try again.');
    } finally {
      setIsReprocessing(false);
      setProcessing(false);
    }
  }, [fileBuffer, headerInput, setRawData, setProcessedData, setStats, setHeaderRowIndex, setProcessing, addMessage]);

  const formatCellValue = (val: unknown): string => {
    if (val === null || val === undefined || val === '') return '';
    return String(val);
  };

  if (!data.length) return null;

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 p-2.5 border-b border-[oklch(0.25_0.03_250)] flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <FileSpreadsheet className="w-4 h-4 text-[oklch(0.75_0.18_195)] shrink-0" />
          <span className="text-sm font-medium text-white truncate">{fileName || 'Untitled'}</span>
          <span className="text-xs text-[oklch(0.55_0.10_195)] shrink-0">
            {(stats?.totalRows ?? 0).toLocaleString()} rows · {stats?.totalCols ?? 0} cols
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Header Row Picker */}
          <div className="relative">
            <button
              onClick={() => { setShowHeaderPicker(!showHeaderPicker); setHeaderInput(String(headerRowIndex + 1)); }}
              className="h-8 px-2.5 text-xs font-medium rounded-lg bg-[oklch(0.75_0.18_195/0.08)] text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.75_0.18_195/0.15)] border border-[oklch(0.75_0.18_195/0.15)] transition-all flex items-center gap-1.5"
            >
              <Rows3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Header: R{headerRowIndex + 1}</span>
              <span className="sm:hidden">R{headerRowIndex + 1}</span>
            </button>
            <AnimatePresence>
              {showHeaderPicker && (
                <motion.div
                  initial={{ opacity: 0, y: -5, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -5, scale: 0.95 }}
                  className="absolute top-full mt-1.5 right-0 z-50 w-64 p-3 rounded-xl glass-panel cyan-border-glow"
                >
                  <p className="text-[11px] text-[oklch(0.70_0.02_250)] mb-2 font-medium">
                    Set Header Row (1-{totalRawRows || '?'})
                  </p>
                  <p className="text-[10px] text-[oklch(0.45_0.01_250)] mb-2">
                    If your file has title/metadata rows above the actual column headers, specify which row contains the headers.
                  </p>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={totalRawRows || 999}
                      value={headerInput}
                      onChange={(e) => setHeaderInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleSetHeaderRow(); if (e.key === 'Escape') setShowHeaderPicker(false); }}
                      className="flex-1 h-8 px-2.5 text-sm rounded-lg bg-[oklch(0.16_0.02_250)] border border-[oklch(0.25_0.03_250)] text-white focus:outline-none focus:border-[oklch(0.55_0.10_195)]"
                      placeholder="Row #"
                    />
                    <button
                      onClick={handleSetHeaderRow}
                      disabled={isReprocessing}
                      className="h-8 w-8 rounded-lg bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] flex items-center justify-center hover:bg-[oklch(0.80_0.18_195)] disabled:opacity-50 transition-all"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setShowHeaderPicker(false)}
                      className="h-8 w-8 rounded-lg text-[oklch(0.50_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)] flex items-center justify-center transition-all"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[oklch(0.50_0.01_250)]" />
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(0); }}
              className="h-8 pl-8 pr-3 text-sm rounded-lg bg-[oklch(0.16_0.02_250)] border border-[oklch(0.25_0.03_250)] text-white placeholder-[oklch(0.50_0.01_250)] focus:outline-none focus:border-[oklch(0.55_0.10_195)] focus:ring-1 focus:ring-[oklch(0.55_0.10_195/0.3)] w-32 md:w-48 transition-all"
            />
          </div>

          <button onClick={() => handleExport('xlsx')} className="h-8 px-2.5 text-xs font-medium rounded-lg bg-[oklch(0.75_0.18_195/0.1)] text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.75_0.18_195/0.2)] border border-[oklch(0.75_0.18_195/0.2)] transition-all flex items-center gap-1">
            <Download className="w-3 h-3" /> <span className="hidden md:inline">XLSX</span>
          </button>
          <button onClick={() => handleExport('csv')} className="h-8 px-2.5 text-xs font-medium rounded-lg bg-[oklch(0.75_0.18_195/0.1)] text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.75_0.18_195/0.2)] border border-[oklch(0.75_0.18_195/0.2)] transition-all flex items-center gap-1">
            <Download className="w-3 h-3" /> <span className="hidden md:inline">CSV</span>
          </button>
          <button onClick={handleReset} className="h-8 w-8 flex items-center justify-center rounded-lg text-[oklch(0.60_0.01_250)] hover:text-[oklch(0.65_0.22_25)] hover:bg-[oklch(0.65_0.22_25/0.1)] transition-all">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-auto scrollbar-thin">
        <table className="w-full text-sm" style={{ tableLayout: 'fixed' }}>
          <thead className="sticky top-0 z-10">
            <tr className="bg-[oklch(0.10_0.015_250)]">
              <th className="w-10 px-1 py-2.5 text-[10px] font-semibold text-[oklch(0.50_0.01_250)] border-b border-r border-[oklch(0.25_0.03_250)] text-center">
                #
              </th>
              {headers.map((header) => (
                <th
                  key={header}
                  onClick={() => handleSort(header)}
                  className="px-2 py-2.5 text-[11px] font-semibold text-[oklch(0.70_0.02_250)] text-left border-b border-r border-[oklch(0.25_0.03_250)] cursor-pointer hover:text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.75_0.18_195/0.05)] transition-colors select-none overflow-hidden text-ellipsis whitespace-nowrap"
                  title={header}
                >
                  <div className="flex items-center gap-1">
                    <span className="truncate flex-1 min-w-0">{header}</span>
                    {sortCol === header ? (
                      sortDir === 'asc' ? <ArrowUp className="w-3 h-3 shrink-0" /> : <ArrowDown className="w-3 h-3 shrink-0" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-20 shrink-0" />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageData.map((row, rowIndex) => (
              <tr
                key={page * PAGE_SIZE + rowIndex}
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
                <td className="px-1 py-1 text-[10px] text-[oklch(0.40_0.01_250)] border-r border-[oklch(0.20_0.02_250)] font-mono text-center">
                  {page * PAGE_SIZE + rowIndex + 1}
                </td>
                {headers.map((header) => {
                  const val = row[header];
                  const display = formatCellValue(val);
                  const isEmpty = display === '';
                  return (
                    <td
                      key={header}
                      className={`px-2 py-1 text-xs border-r border-[oklch(0.20_0.02_250)] overflow-hidden text-ellipsis whitespace-nowrap ${
                        isEmpty
                          ? 'text-[oklch(0.30_0.02_250)]'
                          : 'text-[oklch(0.85_0.01_250)]'
                      }`}
                      title={display}
                    >
                      {display}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between px-3 py-2 border-t border-[oklch(0.25_0.03_250)] bg-[oklch(0.10_0.015_250)]">
        <span className="text-[11px] text-[oklch(0.50_0.01_250)]">
          {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, sortedData.length)} of {sortedData.length}
          {searchTerm && ` (filtered from ${data.length})`}
        </span>
        <div className="flex items-center gap-1">
          <button onClick={() => setPage(0)} disabled={page === 0} className="h-6 px-2 text-[11px] rounded border border-[oklch(0.25_0.03_250)] text-[oklch(0.60_0.01_250)] hover:text-white hover:border-[oklch(0.55_0.10_195)] disabled:opacity-30 disabled:cursor-not-allowed transition-all">
            First
          </button>
          <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="h-6 w-6 flex items-center justify-center rounded border border-[oklch(0.25_0.03_250)] text-[oklch(0.60_0.01_250)] hover:text-white hover:border-[oklch(0.55_0.10_195)] disabled:opacity-30 disabled:cursor-not-allowed transition-all">
            <ChevronLeft className="w-3 h-3" />
          </button>
          <span className="text-[11px] text-white font-medium px-1.5">
            {page + 1} / {totalPages || 1}
          </span>
          <button onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} className="h-6 w-6 flex items-center justify-center rounded border border-[oklch(0.25_0.03_250)] text-[oklch(0.60_0.01_250)] hover:text-white hover:border-[oklch(0.55_0.10_195)] disabled:opacity-30 disabled:cursor-not-allowed transition-all">
            <ChevronRight className="w-3 h-3" />
          </button>
          <button onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1} className="h-6 px-2 text-[11px] rounded border border-[oklch(0.25_0.03_250)] text-[oklch(0.60_0.01_250)] hover:text-white hover:border-[oklch(0.55_0.10_195)] disabled:opacity-30 disabled:cursor-not-allowed transition-all">
            Last
          </button>
        </div>
      </div>
    </div>
  );
}
