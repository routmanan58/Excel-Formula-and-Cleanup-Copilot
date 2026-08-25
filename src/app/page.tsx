'use client';

import { useState, useRef, useCallback, useMemo } from 'react';
import {
  Settings, HelpCircle, Sparkles, Table2, Paintbrush, X,
  Upload, Search, Filter, ArrowUpDown, FileSpreadsheet,
  Maximize2, Minimize2, ArrowLeft, Database,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { DataGrid } from '@/components/excel-copilot/DataGrid';
import { ChatPanel } from '@/components/excel-copilot/ChatPanel';
import { FormulaBar } from '@/components/excel-copilot/FormulaBar';
import { AppSidebar } from '@/components/excel-copilot/AppSidebar';
import { AuthPortal } from '@/components/auth/AuthPortal';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { useAuthStore } from '@/lib/auth-store';
import { motion, AnimatePresence } from 'framer-motion';
import { SessionBar } from '@/components/auth/AuthPortal';
import { SettingsModal, HelpModal, FilterPopover, Toast, useToast } from '@/components/excel-copilot/Modals';

// --- Data Preview Panel (right side) ---
function DataPreviewPanel({ onFullscreen }: { onFullscreen: () => void }) {
  const {
    processedData, fileName, stats, resetData, addMessage, setChatOpen, headers,
    previewFilters, previewSortCol, previewSortDir,
    setPreviewSort,
  } = useExcelCopilotStore();
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async (format: 'xlsx' | 'csv' = 'xlsx') => {
    if (!processedData || !hasData) return;
    setIsExporting(true);
    try {
      const res = await fetch('/api/export-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: processedData, headers, fileName: fileName || 'data', format }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const baseName = (fileName || 'data').split('.').slice(0, -1).join('.') || fileName || 'data';
        a.download = `${baseName}_cleaned.${format}`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`Exported as ${format.toUpperCase()} successfully`);
      }
    } catch { showToast('Export failed'); }
    finally { setIsExporting(false); }
  };
  const hasData = processedData !== null && processedData.length > 0;
  const [searchTerm, setSearchTerm] = useState('');
  const [hoveredRow, setHoveredRow] = useState<number | null>(null);
  const [showFilter, setShowFilter] = useState(false);
  const filterBtnRef = useRef<HTMLButtonElement>(null);
  const [filterRect, setFilterRect] = useState<DOMRect | null>(null);
  const { toast, showToast } = useToast();

  const data = processedData || [];

  // Apply all filters from store
  const filteredData = useMemo(() => {
    let result = data;
    // Text search
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter((row) => Object.values(row).some((v) => String(v).toLowerCase().includes(lower)));
    }
    // Column filters
    for (const f of previewFilters) {
      result = result.filter((row) => {
        const cellVal = String(row[f.col] ?? '').toLowerCase();
        const val = f.val.toLowerCase();
        switch (f.op) {
          case 'contains': return cellVal.includes(val);
          case 'equals': return cellVal === val;
          case 'starts_with': return cellVal.startsWith(val);
          case 'ends_with': return cellVal.endsWith(val);
          case 'greater_than': return Number(row[f.col]) > Number(f.val);
          case 'less_than': return Number(row[f.col]) < Number(f.val);
          case 'not_empty': return row[f.col] !== null && row[f.col] !== undefined && row[f.col] !== '';
          case 'is_empty': return row[f.col] === null || row[f.col] === undefined || row[f.col] === '';
          default: return true;
        }
      });
    }
    return result;
  }, [data, searchTerm, previewFilters]);

  // Apply sort from store
  const sortedData = useMemo(() => {
    if (!previewSortCol) return filteredData;
    return [...filteredData].sort((a, b) => {
      const aVal = a[previewSortCol];
      const bVal = b[previewSortCol];
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return previewSortDir === 'asc' ? aVal - bVal : bVal - aVal;
      }
      return previewSortDir === 'asc'
        ? String(aVal ?? '').localeCompare(String(bVal ?? ''))
        : String(bVal ?? '').localeCompare(String(aVal ?? ''));
    });
  }, [filteredData, previewSortCol, previewSortDir]);

  const displayData = sortedData.slice(0, 50);

  const formatCellValue = (val: unknown): string => {
    if (val === null || val === undefined || val === '') return '';
    return String(val);
  };

  const handleFilterClick = () => {
    if (filterBtnRef.current) {
      setFilterRect(filterBtnRef.current.getBoundingClientRect());
    }
    setShowFilter(!showFilter);
  };

  const handleSortClick = (col: string) => {
    setPreviewSort(col);
  };

  return (
    <section className="flex-1 h-full flex flex-col overflow-hidden relative glass-panel">
      {/* Toolbar */}
      <div className="h-11 border-b border-[oklch(0.25_0.03_250/0.4)] flex items-center justify-between px-4 bg-[oklch(0.10_0.015_250)] shrink-0">
        <div className="flex items-center gap-3 text-xs text-[oklch(0.85_0.01_250)]">
          <Table2 className="w-4 h-4 text-[oklch(0.75_0.18_195)]" />
          <span className="font-bold truncate">{fileName || 'No file loaded'}</span>
          {hasData && (
            <span className="text-[oklch(0.75_0.18_195)] px-2 py-0.5 bg-[oklch(0.75_0.18_195/0.1)] border border-[oklch(0.75_0.18_195/0.15)] rounded text-[10px] font-bold uppercase tracking-wider">
              Preview
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {hasData && (
            <button
              onClick={() => handleExport('xlsx')}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold rounded-lg bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] hover:bg-[oklch(0.80_0.18_195)] disabled:opacity-40 transition-all shadow-sm"
              title="Download cleaned Excel"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          )}
          {hasData && (
            <button
              onClick={resetData}
              className="p-1.5 text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.65_0.22_25)] hover:bg-[oklch(0.18_0.03_250)] rounded transition-colors flex items-center gap-1 text-[11px]"
              title="Clear data & go back"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back</span>
            </button>
          )}
          <button
            ref={filterBtnRef}
            onClick={handleFilterClick}
            className="p-1.5 text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.18_0.03_250)] rounded transition-colors"
            title="Filter columns"
          >
            <Filter className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              if (previewSortCol) { setPreviewSort(null); showToast('Sort cleared'); }
              else showToast('Click a column header to sort');
            }}
            className={`p-1.5 rounded transition-colors ${previewSortCol ? 'text-[oklch(0.75_0.18_195)] bg-[oklch(0.75_0.18_195/0.1)]' : 'text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.18_0.03_250)]'}`}
            title={previewSortCol ? `Sorted by ${previewSortCol} (${previewSortDir}) — click to clear` : 'Sort columns'}
          >
            <ArrowUpDown className="w-4 h-4" />
          </button>
          <button
            onClick={onFullscreen}
            className="p-1.5 text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.18_0.03_250)] rounded transition-colors"
            title="Fullscreen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter Popover */}
      <FilterPopover
        open={showFilter}
        onClose={() => { setShowFilter(false); setFilterRect(null); }}
        anchorRect={filterRect}
      />

      {/* Active filter badges */}
      {previewFilters.length > 0 && (
        <div className="absolute top-12 left-4 right-4 z-20 flex items-center gap-1.5 flex-wrap">
          {previewFilters.map((f, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[oklch(0.75_0.18_195/0.1)] border border-[oklch(0.75_0.18_195/0.2)] text-[10px] text-[oklch(0.75_0.18_195)]"
            >
              <span className="font-medium">{f.col}</span>
              <span className="text-[oklch(0.55_0.01_250)]">{f.op.replace(/_/g, ' ')}</span>
              {f.val && <span>"{f.val}"</span>}
              <button
                onClick={() => useExcelCopilotStore.getState().removePreviewFilter(i)}
                className="ml-0.5 text-[oklch(0.50_0.01_250)] hover:text-white"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Upload or Grid */}
      {hasData ? (
        <div className="flex-1 overflow-auto scrollbar-thin">
          {stats && (
            <div className="px-4 py-2.5 border-b border-[oklch(0.25_0.03_250/0.3)] bg-[oklch(0.10_0.015_250/0.5)] flex items-center gap-3 flex-wrap">
              <span className="text-[10px] font-mono text-[oklch(0.55_0.01_250)]">{stats.totalRows.toLocaleString()} rows</span>
              <span className="text-[10px] font-mono text-[oklch(0.55_0.01_250)]">{stats.totalCols} cols</span>
              <span className="text-[10px] font-mono text-[oklch(0.55_0.01_250)]">{stats.missingCells} empty</span>
              <span className="text-[10px] font-mono text-[oklch(0.55_0.01_250)]">{stats.duplicateRows} dupes</span>
              <div className="flex-1" />
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-[oklch(0.45_0.01_250)]" />
                <input
                  type="text"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-6 pl-7 pr-2 text-[11px] rounded-md bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250/0.4)] text-white placeholder-[oklch(0.45_0.01_250)] focus:outline-none focus:border-[oklch(0.55_0.10_195)] w-36 transition-all"
                />
              </div>
            </div>
          )}
          <div className="p-3">
            <div className="bg-[oklch(0.10_0.015_250)] border border-[oklch(0.25_0.03_250/0.4)] shadow-lg shadow-black/30 rounded-lg overflow-hidden min-w-[500px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[oklch(0.14_0.02_250)] border-b border-[oklch(0.25_0.03_250/0.4)] text-[oklch(0.55_0.01_250)]">
                    <th className="py-2.5 px-3 font-semibold w-10 text-center border-r border-[oklch(0.25_0.03_250/0.3)]">#</th>
                    {headers.map((h) => (
                      <th
                        key={h}
                        onClick={() => handleSortClick(h)}
                        className="py-2.5 px-3 font-semibold border-r border-[oklch(0.25_0.03_250/0.3)] last:border-r-0 text-[oklch(0.70_0.02_250)] cursor-pointer hover:text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.75_0.18_195/0.05)] transition-colors select-none"
                      >
                        <div className="flex items-center gap-1">
                          <span className="truncate">{h}</span>
                          {previewSortCol === h ? (
                            previewSortDir === 'asc'
                              ? <span className="text-[9px] text-[oklch(0.75_0.18_195)]">&#9650;</span>
                              : <span className="text-[9px] text-[oklch(0.75_0.18_195)]">&#9660;</span>
                          ) : (
                            <span className="text-[9px] text-[oklch(0.35_0.01_250)]">&#8693;</span>
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {displayData.map((row, i) => (
                    <tr
                      key={i}
                      onMouseEnter={() => setHoveredRow(i)}
                      onMouseLeave={() => setHoveredRow(null)}
                      onClick={() => {
                        const info = Object.entries(row)
                          .map(([k, v]) => `**${k}**: ${v === '' || v === null || v === undefined ? '_(empty)_' : v}`)
                          .join('\n');
                        addMessage('user', `Show me details of row ${i + 1}`);
                        addMessage('assistant', `**Row ${i + 1} details:**\n\n${info}`);
                        setChatOpen(true);
                      }}
                      className={`border-b border-[oklch(0.20_0.02_250/0.3)] hover:bg-[oklch(0.75_0.18_195/0.04)] transition-colors cursor-pointer ${
                        hoveredRow === i ? 'bg-[oklch(0.75_0.18_195/0.06)]' : ''
                      }`}
                    >
                      <td className="py-1.5 px-3 text-center text-[oklch(0.40_0.01_250)] border-r border-[oklch(0.20_0.02_250/0.3)] bg-[oklch(0.12_0.015_250)] font-mono text-[10px]">
                        {i + 1}
                      </td>
                      {headers.map((h) => {
                        const val = row[h];
                        const display = formatCellValue(val);
                        const isEmpty = display === '';
                        return (
                          <td
                            key={h}
                            className={`py-1.5 px-3 border-r border-[oklch(0.20_0.02_250/0.3)] last:border-r-0 overflow-hidden text-ellipsis whitespace-nowrap ${
                              isEmpty ? 'text-[oklch(0.30_0.02_250)]' : 'text-[oklch(0.85_0.01_250)]'
                            }`}
                            title={display}
                          >
                            {typeof val === 'number' ? <span className="font-mono">{display}</span> : display}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(sortedData.length > 50 || previewFilters.length > 0 || searchTerm) && (
              <p className="text-[10px] text-[oklch(0.45_0.01_250)] mt-2 text-center">
                Showing {Math.min(50, sortedData.length)} of {sortedData.length}{sortedData.length !== data.length ? ` (filtered from ${data.length})` : ''} rows
                {previewFilters.length > 0 && (
                  <button
                    onClick={() => { useExcelCopilotStore.getState().clearPreviewFilters(); showToast('Filters cleared'); }}
                    className="ml-2 text-[oklch(0.65_0.22_25)] hover:underline"
                  >
                    Clear filters
                  </button>
                )}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center p-6">
          <CompactUploadZone />
        </div>
      )}

      <Toast message={toast} onClose={() => {}} />
    </section>
  );
}

// --- Compact upload zone for the data panel ---
function CompactUploadZone() {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeFileType, setActiveFileType] = useState<string>('.xlsx,.xls,.csv');
  const [showDatasets, setShowDatasets] = useState(false);
  const [datasets, setDatasets] = useState<Array<{id:string;name:string;description:string;rows:number;cols:number;size:string;category:string}>>([]);
  const {
    setFile, setRawData, setProcessedData, setStats, addMessage,
    setProcessing, resetData, setHeaderRowIndex, setTotalRawRows,
  } = useExcelCopilotStore();

  const loadDatasets = async () => {
    try {
      const res = await fetch('/api/datasets');
      if (res.ok) {
        const data = await res.json();
        setDatasets(data.datasets || []);
      }
    } catch { /* silent */ }
  };

  const handleLoadDataset = async (datasetId: string) => {
    setIsLoading(true);
    setProcessing(true);
    try {
      const res = await fetch('/api/datasets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ datasetId }),
      });
      if (!res.ok) { setError('Failed to load dataset'); return; }
      const result = await res.json();
      resetData();
      setFile(result.fileName, 0, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      setRawData(result.data, result.headers);
      setProcessedData(result.data);
      setStats(result.stats);
      if (result.headerRowIndex !== undefined) setHeaderRowIndex(result.headerRowIndex);
      setTotalRawRows(result.data.length);
      addMessage('system', `**${result.fileName}** loaded. **${result.stats.totalRows} rows** x **${result.stats.totalCols} columns**. Ask me to analyze, clean, or generate formulas.`);
    } catch { setError('Failed to load dataset'); }
    finally { setIsLoading(false); setProcessing(false); }
  };

  const handleFile = async (file: File) => {
    setError(null);
    setIsLoading(true);
    setProcessing(true);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/process-file', { method: 'POST', body: formData });
      if (!res.ok) { const err = await res.json(); setError(err.error || 'Failed to process file'); return; }
      const result = await res.json();
      resetData();
      setFile(file.name, file.size, file.type);
      setRawData(result.data, result.headers);
      setProcessedData(result.data);
      setStats(result.stats);
      const arrayBuf = await file.arrayBuffer();
      setFileBuffer(Array.from(new Uint8Array(arrayBuf)));
      if (result.headerRowIndex !== undefined) setHeaderRowIndex(result.headerRowIndex);
      if (result.totalRawRows) setTotalRawRows(result.totalRawRows);
      addMessage('system', `**${file.name}** loaded. **${result.stats.totalRows} rows** x **${result.stats.totalCols} columns**. Ask me to analyze, clean, or generate formulas.`);
    } catch { setError('Failed to upload. Try again.'); }
    finally { setIsLoading(false); setProcessing(false); }
  };

  const fileTypeChips = [
    { ext: '.xlsx', accept: '.xlsx' },
    { ext: '.xls', accept: '.xls' },
    { ext: '.csv', accept: '.csv' },
  ];

  return (
    <div className="w-full max-w-sm mx-auto text-center">
      <div
        onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
        onClick={() => document.getElementById('compact-file-input')?.click()}
        className={`relative group cursor-pointer rounded-2xl border-2 border-dashed transition-all duration-300 p-8 text-center
          ${isDragging
            ? 'border-[oklch(0.75_0.18_195)] bg-[oklch(0.75_0.18_195/0.08)] cyan-glow'
            : 'border-[oklch(0.30_0.04_250)] hover:border-[oklch(0.55_0.10_195)] hover:bg-[oklch(0.16_0.02_250/0.5)]'
          } glass-panel-light`}
      >
        <input
          id="compact-file-input"
          type="file"
          accept={activeFileType}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }}
          className="hidden"
        />
        <motion.div animate={isDragging ? { scale: 1.05, y: -4 } : { scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }} className="flex flex-col items-center gap-3">
          <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300 ${
            isDragging ? 'bg-[oklch(0.75_0.18_195/0.15)]' : 'bg-[oklch(0.18_0.03_250)]'
          }`}>
            {isLoading ? (
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                <Upload className="w-8 h-8 text-[oklch(0.75_0.18_195)]" />
              </motion.div>
            ) : isDragging ? (
              <Upload className="w-8 h-8 text-[oklch(0.75_0.18_195)]" />
            ) : (
              <FileSpreadsheet className="w-8 h-8 text-[oklch(0.55_0.10_195)]" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-white mb-1">
              {isDragging ? 'Drop here' : 'Upload Spreadsheet'}
            </p>
            <p className="text-xs text-[oklch(0.55_0.01_250)]">
              Drag & drop or click to browse
            </p>
          </div>
          {/* File type chips - clicking filters the file picker */}
          <div className="flex items-center gap-2 text-[10px]">
            {fileTypeChips.map((chip) => (
              <button
                key={chip.ext}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveFileType(chip.accept);
                  // Trigger file input with this filter
                  const input = document.getElementById('compact-file-input') as HTMLInputElement;
                  if (input) {
                    input.accept = chip.accept;
                    input.click();
                  }
                }}
                className={`px-2 py-0.5 rounded font-mono transition-all ${
                  activeFileType === chip.accept
                    ? 'bg-[oklch(0.75_0.18_195/0.15)] text-[oklch(0.75_0.18_195)] border border-[oklch(0.75_0.18_195/0.3)]'
                    : 'bg-[oklch(0.18_0.03_250)] text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.70_0.02_250)]'
                }`}
              >
                {chip.ext}
              </button>
            ))}
          </div>
        </motion.div>
      </div>
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="mt-3 p-2.5 rounded-lg bg-[oklch(0.65_0.22_25/0.1)] border border-[oklch(0.65_0.22_25/0.2)] flex items-center gap-2 text-xs"
          >
            <X className="w-3.5 h-3.5 text-[oklch(0.65_0.22_25)]" />
            <span className="text-[oklch(0.75_0.15_25)]">{error}</span>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        onClick={() => { if (!showDatasets) loadDatasets(); setShowDatasets(!showDatasets); }}
        className="flex items-center gap-2 mx-auto text-xs text-[oklch(0.55_0.10_195)] hover:text-[oklch(0.75_0.18_195)] transition-colors mt-3"
      >
        <Database className="w-3.5 h-3.5" />
        <span>{showDatasets ? 'Hide' : 'Try Sample Datasets'}</span>
      </button>
      {showDatasets && datasets.length > 0 && (
        <div className="mt-3 space-y-2">
          {datasets.map((ds) => (
            <button
              key={ds.id}
              onClick={() => handleLoadDataset(ds.id)}
              disabled={isLoading}
              className="w-full p-3 rounded-xl text-left bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)] hover:border-[oklch(0.75_0.18_195/0.3)] transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white group-hover:text-[oklch(0.75_0.18_195)] transition-colors">{ds.name}</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-[oklch(0.75_0.18_195/0.1)] text-[oklch(0.75_0.18_195)] font-bold uppercase">{ds.category}</span>
              </div>
              <p className="text-[10px] text-[oklch(0.50_0.01_250)] mt-1 leading-relaxed">{ds.description}</p>
              <div className="flex gap-3 mt-2 text-[10px] text-[oklch(0.45_0.01_250)]">
                <span>{ds.rows} rows</span>
                <span>{ds.cols} cols</span>
                <span>{ds.size}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// --- Main App ---
const MAIN_TABS = ['Chat', 'Data Grid', 'Cleaning Hub'] as const;
type MainTab = typeof MAIN_TABS[number];

function ExcelCopilotApp() {
  const [activeTab, setActiveTab] = useState<MainTab>('Chat');
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const { processedData, isProcessing } = useExcelCopilotStore();
  const hasData = processedData !== null && processedData.length > 0;

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen(prev => !prev);
  }, []);

  return (
    <div className={`h-screen w-screen flex flex-col overflow-hidden ${isFullscreen ? 'fixed inset-0 z-[80]' : ''}`}>
      {/* Ambient Background Effects */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] rounded-full bg-[oklch(0.75_0.18_195/0.03)] blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] rounded-full bg-[oklch(0.55_0.12_200/0.03)] blur-[100px]" />
      </div>

      {/* Mobile Top Bar */}
      <nav className="md:hidden flex justify-between items-center w-full px-4 h-14 bg-[oklch(0.10_0.015_250/0.8)] backdrop-blur-xl border-b border-[oklch(0.25_0.03_250/0.3)] z-50">
        <span className="text-lg font-bold ai-gradient-text tracking-tight">Excel Copilot</span>
        <div className="flex gap-4">
          <button onClick={() => setShowSettings(true)} className="text-[oklch(0.75_0.18_195)]"><Settings className="w-5 h-5" /></button>
          <button onClick={() => setShowHelp(true)} className="text-[oklch(0.75_0.18_195)]"><HelpCircle className="w-5 h-5" /></button>
        </div>
      </nav>

      {/* Mobile Tabs */}
      <div className="md:hidden flex w-full bg-[oklch(0.10_0.015_250/0.8)] border-b border-[oklch(0.25_0.03_250/0.3)] px-4 overflow-x-auto">
        <div className="flex gap-6 py-2">
          {MAIN_TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`cursor-pointer whitespace-nowrap text-[10px] font-bold uppercase tracking-wider transition-colors ${
                activeTab === tab
                  ? 'text-[oklch(0.75_0.18_195)] border-b-2 border-[oklch(0.75_0.18_195)] pb-1'
                  : 'text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.75_0.18_195)]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop Sidebar */}
      <AppSidebar onOpenSettings={() => setShowSettings(true)} />

      {/* Fullscreen overlay exit button */}
      <AnimatePresence>
        {isFullscreen && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
            onClick={toggleFullscreen}
            className="fixed top-4 right-4 z-[85] p-2 rounded-lg glass-panel text-[oklch(0.70_0.02_250)] hover:text-white transition-colors"
            title="Exit fullscreen"
          >
            <Minimize2 className="w-5 h-5" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <main className={`flex-1 flex flex-col relative ${isFullscreen ? '' : 'md:ml-[300px]'} h-full overflow-hidden z-10`}>
        {/* Desktop Top Tab Bar */}
        <nav className="hidden md:flex justify-between items-center w-full px-6 h-14 bg-[oklch(0.10_0.015_250/0.8)] backdrop-blur-xl border-b border-[oklch(0.25_0.03_250/0.3)] z-30">
          <div className="flex gap-8 h-full items-center">
            {MAIN_TABS.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex flex-col justify-center h-full cursor-pointer text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  activeTab === tab
                    ? 'text-[oklch(0.75_0.18_195)] border-b-2 border-[oklch(0.75_0.18_195)]'
                    : 'text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.75_0.18_195)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSettings(true)}
              className="text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.75_0.18_195)] transition-colors"
              title="Settings"
            >
              <Settings className="w-5 h-5" />
            </button>
            <button
              onClick={() => setShowHelp(true)}
              className="text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.75_0.18_195)] transition-colors"
              title="Help"
            >
              <HelpCircle className="w-5 h-5" />
            </button>
            <div className={`w-2 h-2 rounded-full ${isProcessing ? 'bg-[oklch(0.80_0.18_85)] pulse-cyan' : 'bg-[oklch(0.65_0.15_160)]'}`} title={isProcessing ? 'Processing...' : 'Ready'} />
            <SessionBar />
          </div>
        </nav>

        {/* Formula Bar */}
        {hasData && activeTab === 'Data Grid' && <FormulaBar />}

        {/* Split View */}
        <div className={`flex-1 flex flex-col lg:flex-row overflow-hidden ${isFullscreen ? 'bg-[oklch(0.08_0.01_250)]' : ''}`}>
          {/* Chat Section */}
          <section className={`flex-[1.2] flex flex-col h-full border-r border-[oklch(0.25_0.03_250/0.3)] relative glass-panel ${isFullscreen ? 'hidden lg:flex' : ''}`}>
            <ChatPanel />
          </section>

          {/* Data Section */}
          {activeTab === 'Chat' && (
            <DataPreviewPanel onFullscreen={toggleFullscreen} />
          )}
          {activeTab === 'Data Grid' && hasData && (
            <section className="flex-1 h-full flex flex-col overflow-hidden">
              <DataGrid />
            </section>
          )}
          {activeTab === 'Data Grid' && !hasData && (
            <section className="flex-1 h-full flex flex-col overflow-hidden">
              <DataPreviewPanel onFullscreen={toggleFullscreen} />
            </section>
          )}
          {activeTab === 'Cleaning Hub' && (
            <section className="flex-1 h-full flex flex-col overflow-hidden">
              <CleaningHubPanel />
            </section>
          )}
        </div>
      </main>

      {/* Global Modals */}
      <SettingsModal open={showSettings} onClose={() => setShowSettings(false)} />
      <HelpModal open={showHelp} onClose={() => setShowHelp(false)} />
    </div>
  );
}

// --- Cleaning Hub Panel ---
function CleaningHubPanel() {
  const { processedData, cleanupHistory, sendCopilotMessage, setChatOpen, resetData } = useExcelCopilotStore();
  const hasData = processedData !== null && processedData.length > 0;

  const cleaningActions = [
    { label: 'Remove Duplicates', desc: 'Find and eliminate duplicate rows', prompt: 'Find and remove duplicate rows', color: 'oklch(0.65 0.22 25)' },
    { label: 'Fix Empty Cells', desc: 'Fill or remove missing values', prompt: 'Fix empty cells in the data', color: 'oklch(0.75 0.18 195)' },
    { label: 'Standardize Formats', desc: 'Normalize dates, currencies, text case', prompt: 'Standardize all column formats', color: 'oklch(0.65 0.15 180)' },
    { label: 'Trim Whitespace', desc: 'Remove leading/trailing spaces', prompt: 'Trim whitespace from all text columns', color: 'oklch(0.80 0.12 80)' },
    { label: 'Remove Outliers', desc: 'Detect and flag statistical outliers', prompt: 'Detect and remove outliers', color: 'oklch(0.70 0.15 200)' },
    { label: 'Normalize Text', desc: 'Fix capitalization and encoding', prompt: 'Normalize text columns (proper case, fix encoding)', color: 'oklch(0.75 0.15 300)' },
  ];

  return (
    <div className="h-full flex flex-col overflow-y-auto scrollbar-thin p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-bold text-white mb-1">Cleaning Hub</h2>
          <p className="text-xs text-[oklch(0.55_0.01_250)]">
            {hasData ? 'Select an operation or ask the copilot' : 'Upload a file to access cleaning tools'}
          </p>
        </div>
        {hasData && (
          <button
            onClick={resetData}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.65_0.22_25)] hover:bg-[oklch(0.18_0.03_250)] rounded-lg transition-colors border border-[oklch(0.25_0.03_250/0.3)]"
            title="Clear data & go back"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {hasData ? (
        <div className="grid grid-cols-2 gap-3">
          {cleaningActions.map((action) => (
            <motion.button
              key={action.label}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => { sendCopilotMessage(action.prompt); setChatOpen(true); }}
              className="p-4 rounded-xl text-left transition-all group cursor-pointer bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)] hover:border-[oklch(0.75_0.18_195/0.3)]"
            >
              <div className="w-10 h-10 rounded-lg flex items-center justify-center mb-3" style={{ background: action.color.replace(')', ' / 0.12)') }}>
                <Paintbrush className="w-5 h-5" style={{ color: action.color }} />
              </div>
              <h3 className="text-sm font-semibold text-white mb-1 group-hover:text-[oklch(0.75_0.18_195)] transition-colors">
                {action.label}
              </h3>
              <p className="text-[11px] text-[oklch(0.50_0.01_250)] leading-relaxed">{action.desc}</p>
            </motion.button>
          ))}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-sm text-[oklch(0.45_0.01_250)]">Upload a file to see cleaning options</p>
        </div>
      )}

      {cleanupHistory.length > 0 && (
        <div className="mt-8">
          <h3 className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider mb-3">Recent Actions</h3>
          <div className="flex flex-col gap-2">
            {cleanupHistory.slice(0, 5).map((action) => (
              <div key={action.id} className="p-3 rounded-lg bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[oklch(0.85_0.01_250)]">{action.label}</span>
                  <span className="text-[10px] text-[oklch(0.45_0.01_250)]">{action.affectedRows} rows</span>
                </div>
                <p className="text-[10px] text-[oklch(0.50_0.01_250)] mt-0.5">{action.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  const { isAuthenticated } = useAuthStore();

  return (
    <AuthProvider>
      {isAuthenticated ? <ExcelCopilotApp /> : <AuthPortal />}
    </AuthProvider>
  );
}
