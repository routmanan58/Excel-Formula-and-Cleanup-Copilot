'use client';

import { useState, useRef } from 'react';
import {
  Home, History, Zap, BarChart3, FileSpreadsheet,
  Settings, Upload, DollarSign, Paintbrush, Scissors,
  FunctionSquare, RefreshCw, Trash2, X, Database,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { SessionBar } from '@/components/auth/AuthPortal';
import { motion } from 'framer-motion';
import { HistoryPanel, PromptsPanel, InsightsPanel, FilesPanel, useToast, Toast } from './Modals';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'history', label: 'History', icon: History },
  { id: 'prompts', label: 'Prompts', icon: Zap },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
  { id: 'files', label: 'Files', icon: FileSpreadsheet },
];

const QUICK_PROMPTS = [
  { label: 'Format Currencies', icon: DollarSign, prompt: 'Format all currency columns' },
  { label: 'Deduplicate', icon: Trash2, prompt: 'Find and remove duplicates' },
  { label: 'Extract Regions', icon: Scissors, prompt: 'Extract region from address column' },
];

export function AppSidebar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const {
    fileName, stats, processedData, cleanupHistory,
    sendCopilotMessage, setChatOpen, resetData, addMessage,
  } = useExcelCopilotStore();
  const { toast, showToast } = useToast();

  const hasData = processedData !== null && processedData.length > 0;
  const [activeNav, setActiveNav] = useState('home');
  const [showDatasets, setShowDatasets] = useState(false);
  const [datasets, setDatasets] = useState<Array<{id:string;name:string;description:string;rows:number;cols:number;category:string}>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async (format: 'xlsx' | 'csv' = 'xlsx') => {
    if (!processedData || !hasData) {
      showToast('No data to export');
      return;
    }
    const { headers } = useExcelCopilotStore.getState();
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
        a.download = `${(fileName || 'data').replace(/\.[^.]+$/, '')}_cleaned.${format}`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`Exported as ${format.toUpperCase()} successfully`);
      }
    } catch {
      showToast('Export failed');
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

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
    try {
      const res = await fetch('/api/datasets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ datasetId }),
      });
      if (!res.ok) { showToast('Failed to load dataset'); return; }
      const result = await res.json();
      const { setFile, setRawData, setProcessedData, setStats, setHeaderRowIndex, setTotalRawRows } = useExcelCopilotStore.getState();
      resetData();
      setFile(result.fileName, 0, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      setRawData(result.data, result.headers);
      setProcessedData(result.data);
      setStats(result.stats);
      setTotalRawRows(result.data.length);
      addMessage('system', `**${result.fileName}** loaded. **${result.stats.totalRows} rows** x **${result.stats.totalCols} columns**.`);
      showToast(`${result.fileName} loaded`);
    } catch { showToast('Failed to load dataset'); }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    e.target.value = '';

    const formData = new FormData();
    formData.append('file', f);
    try {
      const res = await fetch('/api/process-file', { method: 'POST', body: formData });
      if (!res.ok) { showToast('Failed to process file'); return; }
      const result = await res.json();
      const { setFile, setRawData, setProcessedData, setStats, setFileBuffer, setHeaderRowIndex, setTotalRawRows } = useExcelCopilotStore.getState();
      resetData();
      setFile(f.name, f.size, f.type);
      setRawData(result.data, result.headers);
      setProcessedData(result.data);
      setStats(result.stats);
      const arrayBuf = await f.arrayBuffer();
      setFileBuffer(Array.from(new Uint8Array(arrayBuf)));
      if (result.headerRowIndex !== undefined) setHeaderRowIndex(result.headerRowIndex);
      if (result.totalRawRows) setTotalRawRows(result.totalRawRows);
      addMessage('system', `**${f.name}** loaded. **${result.stats.totalRows} rows** x **${result.stats.totalCols} columns**. Ask me to analyze, clean, or generate formulas.`);
      showToast(`${f.name} uploaded successfully`);
    } catch {
      showToast('Upload failed');
    }
  };

  const handleHistoryRefresh = (actionLabel: string) => {
    sendCopilotMessage(`Re-run: ${actionLabel}`);
    setChatOpen(true);
    showToast(`Re-running: ${actionLabel}`);
  };

  return (
    <aside className="hidden md:flex fixed left-0 top-0 h-full flex-col p-4 z-40 w-[300px] border-r border-[oklch(0.25_0.03_250/0.4)] glass-panel overflow-hidden">
      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileChange} />

      {/* Logo */}
      <div className="mb-6 shrink-0">
        <h1 className="text-xl font-bold ai-gradient-text tracking-tight">Excel Copilot</h1>
      </div>

      {/* Current Workbook Card */}
      <div className="mb-4 p-4 rounded-xl bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)] relative overflow-hidden group hover:border-[oklch(0.75_0.18_195/0.3)] transition-colors shrink-0">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2 text-[oklch(0.75_0.18_195)]">
            <FileSpreadsheet className="w-4 h-4" />
            <h2 className="text-sm font-semibold">Current Workbook</h2>
          </div>
        </div>
        <p
          className="text-sm text-white mb-1 font-bold truncate cursor-pointer hover:text-[oklch(0.75_0.18_195)] transition-colors"
          onClick={handleUploadClick}
          title={hasData ? fileName || '' : 'Click to upload'}
        >
          {fileName || 'No file loaded'}
        </p>
        <p
          className={`text-xs ${hasData ? 'text-[oklch(0.55_0.01_250)]' : 'text-[oklch(0.55_0.10_195)] cursor-pointer hover:underline'}`}
          onClick={!hasData ? handleUploadClick : undefined}
        >
          {hasData
            ? `${(stats?.totalRows ?? 0).toLocaleString()} Rows \u2022 ${stats?.totalCols || 0} Cols`
            : 'Upload to get started'}
        </p>
        {hasData && (
          <div className="flex gap-2 mt-3">
            <button
              onClick={() => handleExport('xlsx')}
              className="flex-1 py-2 bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] rounded-lg text-xs font-semibold hover:bg-[oklch(0.80_0.18_195)] transition-colors flex items-center justify-center gap-2"
            >
              <span>Export XLSX</span>
              <Upload className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleExport('csv')}
              className="flex-1 py-2 bg-[oklch(0.14_0.02_250)] text-[oklch(0.75_0.18_195)] border border-[oklch(0.75_0.18_195/0.2)] rounded-lg text-xs font-semibold hover:bg-[oklch(0.75_0.18_195/0.1)] transition-colors flex items-center justify-center gap-2"
            >
              <span>Export CSV</span>
            </button>
          </div>
        )}
      </div>

      {/* Sample Datasets */}
      <button
        onClick={() => { if (!showDatasets) loadDatasets(); setShowDatasets(!showDatasets); }}
        className="w-full flex items-center gap-2 px-3 py-2 mb-4 rounded-lg text-xs text-[oklch(0.55_0.10_195)] hover:text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.18_0.03_250)] transition-all"
      >
        <Database className="w-4 h-4" />
        <span>Sample Datasets</span>
      </button>
      {showDatasets && datasets.length > 0 && (
        <div className="mb-4 space-y-1.5">
          {datasets.map((ds) => (
            <button
              key={ds.id}
              onClick={() => handleLoadDataset(ds.id)}
              className="w-full p-2.5 rounded-lg text-left bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)] hover:border-[oklch(0.75_0.18_195/0.3)] transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-white group-hover:text-[oklch(0.75_0.18_195)] transition-colors truncate">{ds.name}</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-[oklch(0.75_0.18_195/0.1)] text-[oklch(0.75_0.18_195)] font-bold uppercase shrink-0 ml-2">{ds.category}</span>
              </div>
              <div className="flex gap-2 mt-1 text-[10px] text-[oklch(0.45_0.01_250)]">
                <span>{ds.rows} rows</span>
                <span>{ds.cols} cols</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Navigation */}
      <nav className="shrink-0">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveNav(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-[oklch(0.75_0.18_195/0.12)] text-[oklch(0.75_0.18_195)] font-bold translate-x-1'
                  : 'text-[oklch(0.55_0.01_250)] hover:bg-[oklch(0.18_0.03_250)] hover:text-[oklch(0.85_0.01_250)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Dynamic Panel Content based on nav */}
      <div className="flex-1 min-h-0 overflow-hidden mt-3 border-t border-[oklch(0.25_0.03_250/0.3)] pt-3">
        {activeNav === 'home' && (
          <div className="h-full flex flex-col overflow-y-auto scrollbar-thin">
            {/* Quick Prompts */}
            <div className="mb-4">
              <h3 className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] mb-3 uppercase tracking-wider">
                Quick Prompts
              </h3>
              <div className="flex flex-wrap gap-2">
                {QUICK_PROMPTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      onClick={() => {
                        sendCopilotMessage(item.prompt);
                        setChatOpen(true);
                      }}
                      className="px-3 py-1.5 bg-[oklch(0.14_0.02_250)] rounded-full text-xs text-[oklch(0.70_0.02_250)] hover:bg-[oklch(0.18_0.03_250)] hover:border-[oklch(0.75_0.18_195/0.3)] transition-colors border border-[oklch(0.25_0.03_250/0.3)] flex items-center gap-1.5"
                    >
                      <Icon className="w-3 h-3 text-[oklch(0.75_0.18_195)]" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Formula History */}
            <div>
              <h3 className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider mb-3">
                Formula History
              </h3>
              {cleanupHistory.length > 0 ? (
                <div className="flex flex-col gap-1.5">
                  {cleanupHistory.slice(0, 5).map((action) => (
                    <div
                      key={action.id}
                      className="group flex items-center justify-between p-2 rounded-lg hover:bg-[oklch(0.18_0.03_250)] transition-colors cursor-pointer border border-transparent hover:border-[oklch(0.25_0.03_250/0.3)]"
                      onClick={() => handleHistoryRefresh(action.label)}
                      title={`Click to re-run: ${action.label}`}
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <FunctionSquare className="w-4 h-4 text-[oklch(0.75_0.18_195)] shrink-0" />
                        <div className="flex flex-col overflow-hidden">
                          <span className="text-xs font-mono text-[oklch(0.80_0.01_250)] truncate">
                            {action.label}
                          </span>
                          <span className="text-[10px] text-[oklch(0.45_0.01_250)]">
                            {action.affectedRows} rows affected
                          </span>
                        </div>
                      </div>
                      <RefreshCw className="w-3.5 h-3.5 text-[oklch(0.50_0.01_250)] opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[oklch(0.40_0.01_250)] px-1">
                  No formulas applied yet. Ask the copilot to generate one.
                </p>
              )}
            </div>
          </div>
        )}

        {activeNav === 'history' && <HistoryPanel />}
        {activeNav === 'prompts' && <PromptsPanel />}
        {activeNav === 'insights' && <InsightsPanel />}
        {activeNav === 'files' && <FilesPanel />}
      </div>

      {/* Bottom Actions */}
      <div className="shrink-0 pt-3 border-t border-[oklch(0.25_0.03_250/0.3)] flex flex-col gap-1">
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-3 px-3 py-2 text-xs text-[oklch(0.55_0.01_250)] hover:bg-[oklch(0.18_0.03_250)] hover:text-[oklch(0.85_0.01_250)] transition-all rounded-lg"
        >
          <Settings className="w-4 h-4" />
          <span>Settings</span>
        </button>
        <SessionBar />
      </div>

      {/* Toast */}
      <Toast message={toast} onClose={() => {}} />
    </aside>
  );
}
