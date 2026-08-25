'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  X, Settings, HelpCircle, Keyboard, Sparkles, Upload, Download,
  Trash2, History, Zap, BarChart3, FileSpreadsheet, Home, Table2,
  Copy, Check, Filter, Maximize2, Minimize2, RefreshCw,
  AlertTriangle, Info, ChevronDown, Search, DollarSign,
  Paintbrush, Scissors, FunctionSquare, RotateCcw,
  FileText, MessageSquare, TrendingUp, Database, Eye,
  Calendar, Columns3, ArrowUpDown, Clock, Shield, Globe,
  Monitor, Moon, Sun, Volume2, VolumeX, Bell, BellOff,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { motion, AnimatePresence } from 'framer-motion';

// ===================== MODAL WRAPPER =====================
function Modal({ open, onClose, title, children, wide }: {
  open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    if (open) window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className={`fixed inset-0 z-[91] flex items-center justify-center p-4 pointer-events-none`}
          >
            <div
              className={`${wide ? 'max-w-2xl' : 'max-w-lg'} w-full max-h-[85vh] flex flex-col rounded-2xl glass-panel-dark overflow-hidden pointer-events-auto`}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-[oklch(0.25_0.03_250/0.4)] shrink-0">
                <h2 className="text-base font-bold text-white flex items-center gap-2">{title}</h2>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-[oklch(0.50_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)] transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {/* Body */}
              <div className="flex-1 overflow-y-auto scrollbar-thin p-6">
                {children}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ===================== SETTINGS MODAL =====================
export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { resetData, clearMessages, fileName, processedData, messages, cleanupHistory } = useExcelCopilotStore();
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const handleClearAll = () => {
    resetData();
    clearMessages();
    showToast('All data and chat history cleared');
  };

  const handleExport = async (format: 'xlsx' | 'csv') => {
    if (!processedData) return;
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
        a.download = `${(fileName || 'data').replace(/\.[^.]+$/, '')}_export.${format}`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`Exported as ${format.toUpperCase()} successfully`);
      }
    } catch {
      showToast('Export failed');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={<><Settings className="w-5 h-5 text-[oklch(0.75_0.18_195)]" /> Settings</>}>
      <div className="space-y-6">
        {/* Data Management */}
        <div>
          <h3 className="text-sm font-semibold text-[oklch(0.75_0.18_195)] mb-3 flex items-center gap-2">
            <Database className="w-4 h-4" /> Data Management
          </h3>
          <div className="space-y-2">
            <div className="flex items-center justify-between p-3 rounded-xl bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)]">
              <div>
                <p className="text-sm text-white">Clear All Data</p>
                <p className="text-xs text-[oklch(0.50_0.01_250)]">Remove loaded file, chat history & cleanup actions</p>
              </div>
              <button
                onClick={handleClearAll}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[oklch(0.65_0.22_25/0.15)] text-[oklch(0.65_0.22_25)] hover:bg-[oklch(0.65_0.22_25/0.25)] transition-all flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)]">
              <div>
                <p className="text-sm text-white">Export Data</p>
                <p className="text-xs text-[oklch(0.50_0.01_250)]">Download cleaned data as XLSX or CSV</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleExport('xlsx')} className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[oklch(0.75_0.18_195/0.1)] text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.75_0.18_195/0.2)] border border-[oklch(0.75_0.18_195/0.2)] transition-all flex items-center gap-1">
                  <Download className="w-3 h-3" /> XLSX
                </button>
                <button onClick={() => handleExport('csv')} className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[oklch(0.75_0.18_195/0.1)] text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.75_0.18_195/0.2)] border border-[oklch(0.75_0.18_195/0.2)] transition-all flex items-center gap-1">
                  <Download className="w-3 h-3" /> CSV
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Current Session Stats */}
        <div>
          <h3 className="text-sm font-semibold text-[oklch(0.75_0.18_195)] mb-3 flex items-center gap-2">
            <Monitor className="w-4 h-4" /> Session Info
          </h3>
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)] text-center">
              <p className="text-lg font-bold text-[oklch(0.75_0.18_195)]">{messages.length}</p>
              <p className="text-[10px] text-[oklch(0.50_0.01_250)]">Messages</p>
            </div>
            <div className="p-3 rounded-xl bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)] text-center">
              <p className="text-lg font-bold text-[oklch(0.65_0.15_180)]">{cleanupHistory.length}</p>
              <p className="text-[10px] text-[oklch(0.50_0.01_250)]">Actions</p>
            </div>
            <div className="p-3 rounded-xl bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)] text-center">
              <p className="text-lg font-bold text-[oklch(0.80_0.12_80)]">{processedData ? `${(processedData.length / 1000).toFixed(1)}k` : '0'}</p>
              <p className="text-[10px] text-[oklch(0.50_0.01_250)]">Rows</p>
            </div>
          </div>
        </div>

        {/* Keyboard Shortcuts */}
        <div>
          <h3 className="text-sm font-semibold text-[oklch(0.75_0.18_195)] mb-3 flex items-center gap-2">
            <Keyboard className="w-4 h-4" /> Keyboard Shortcuts
          </h3>
          <div className="space-y-1.5">
            {[
              ['Enter', 'Send message'],
              ['Shift + Enter', 'New line in chat'],
              ['Escape', 'Close modal / Cancel'],
              ['Ctrl + K', 'Focus chat input'],
            ].map(([key, desc]) => (
              <div key={key} className="flex items-center justify-between py-1.5">
                <span className="text-xs text-[oklch(0.70_0.02_250)]">{desc}</span>
                <kbd className="px-2 py-0.5 text-[10px] font-mono rounded bg-[oklch(0.18_0.03_250)] border border-[oklch(0.25_0.03_250)] text-[oklch(0.60_0.01_250)]">{key}</kbd>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-xl glass-panel text-xs text-[oklch(0.75_0.18_195)] flex items-center gap-2"
          >
            <Check className="w-3.5 h-3.5" /> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}

// ===================== HELP MODAL =====================
export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const sections = [
    {
      title: 'Getting Started',
      icon: Upload,
      items: [
        'Upload an Excel (.xlsx/.xls) or CSV file using the upload zone or the + button in chat',
        'Once loaded, ask the copilot to analyze, clean, or generate formulas for your data',
        'Use the Data Grid tab for a full spreadsheet view with sorting and pagination',
      ],
    },
    {
      title: 'Chat Copilot',
      icon: MessageSquare,
      items: [
        'Ask natural language questions like "Summarize my data" or "Find duplicates"',
        'Request formulas: "Write a VLOOKUP formula for matching product IDs"',
        'Click quick action tiles for one-tap common operations',
        'Use the action bar below messages for quick prompts when data is loaded',
      ],
    },
    {
      title: 'Data Cleaning',
      icon: Paintbrush,
      items: [
        'Open Cleaning Hub tab for a grid of cleaning operations',
        'Apply operations like trim whitespace, remove duplicates, fix dates',
        'Use "Undo" to revert data back to its original state',
        'Export cleaned data as XLSX or CSV from the toolbar or sidebar',
      ],
    },
    {
      title: 'Formula Bar',
      icon: FunctionSquare,
      items: [
        'Visible on the Data Grid tab when data is loaded',
        'Type =COPILOT("your instruction") to send AI instructions from the formula bar',
        'Type any Excel formula (e.g., =VLOOKUP) to get an explanation in chat',
      ],
    },
    {
      title: 'Data Grid',
      icon: Table2,
      items: [
        'Click column headers to sort ascending/descending',
        'Use search bar to filter rows across all columns',
        'Click any row to see its details in the chat panel',
        'Change the header row with the "Header: R#" button',
      ],
    },
  ];

  return (
    <Modal open={open} onClose={onClose} title={<><HelpCircle className="w-5 h-5 text-[oklch(0.75_0.18_195)]" /> Help & Guide</>} wide>
      <div className="space-y-6">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <div key={section.title}>
              <h3 className="text-sm font-semibold text-[oklch(0.75_0.18_195)] mb-3 flex items-center gap-2">
                <Icon className="w-4 h-4" /> {section.title}
              </h3>
              <ul className="space-y-2 ml-6">
                {section.items.map((item, i) => (
                  <li key={i} className="text-xs text-[oklch(0.70_0.02_250)] leading-relaxed flex gap-2">
                    <span className="text-[oklch(0.40_0.01_250)] mt-0.5">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

// ===================== HISTORY PANEL (in sidebar) =====================
export function HistoryPanel() {
  const { messages, cleanupHistory } = useExcelCopilotStore();

  const chatMessages = messages.filter(m => m.role !== 'system');

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
      <div>
        <h3 className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider mb-3">Chat History</h3>
        {chatMessages.length === 0 ? (
          <p className="text-xs text-[oklch(0.40_0.01_250)]">No messages yet</p>
        ) : (
          <div className="space-y-2">
            {chatMessages.map((msg) => (
              <div key={msg.id} className={`p-2.5 rounded-lg border border-[oklch(0.25_0.03_250/0.3)] ${
                msg.role === 'user' ? 'bg-[oklch(0.20_0.04_250/0.4)]' : 'bg-[oklch(0.10_0.015_250/0.6)]'
              }`}>
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[oklch(0.50_0.01_250)]">
                    {msg.role === 'user' ? 'You' : 'AI'}
                  </span>
                  <span className="text-[10px] text-[oklch(0.35_0.01_250)]">
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-xs text-[oklch(0.70_0.02_250)] line-clamp-2 leading-relaxed">
                  {msg.content.slice(0, 120)}{msg.content.length > 120 ? '...' : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {cleanupHistory.length > 0 && (
        <div>
          <h3 className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider mb-3">Action History</h3>
          <div className="space-y-2">
            {cleanupHistory.map((action) => (
              <div key={action.id} className="p-2.5 rounded-lg bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[oklch(0.80_0.01_250)]">{action.label}</span>
                  <span className="text-[10px] text-[oklch(0.50_0.01_250)]">{action.affectedRows} rows</span>
                </div>
                <p className="text-[10px] text-[oklch(0.45_0.01_250)] mt-0.5">{action.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ===================== PROMPTS LIBRARY PANEL =====================
export function PromptsPanel() {
  const { sendCopilotMessage, processedData } = useExcelCopilotStore();
  const hasData = processedData !== null && processedData.length > 0;

  const promptCategories = [
    {
      title: 'Formulas',
      icon: FunctionSquare,
      color: 'oklch(0.75 0.18 195)',
      prompts: [
        { label: 'VLOOKUP formula', desc: 'Look up values from another table', prompt: 'Generate a VLOOKUP formula to match data' },
        { label: 'XLOOKUP formula', desc: 'Modern flexible lookup', prompt: 'How does XLOOKUP work? Give me an example' },
        { label: 'SUMIF formula', desc: 'Conditional sum', prompt: 'Write a SUMIF formula for my data' },
        { label: 'INDEX/MATCH', desc: 'Powerful lookup combo', prompt: 'Explain INDEX/MATCH with examples' },
        { label: 'IF/IFS formula', desc: 'Conditional logic', prompt: 'Write a nested IF formula' },
        { label: 'COUNTIF formula', desc: 'Count with conditions', prompt: 'Write a COUNTIF formula' },
      ],
    },
    {
      title: 'Data Cleaning',
      icon: Paintbrush,
      color: 'oklch(0.80 0.12 80)',
      prompts: [
        { label: 'Remove duplicates', desc: 'Find and eliminate duplicate rows', prompt: 'Find and remove duplicate rows' },
        { label: 'Trim whitespace', desc: 'Clean extra spaces', prompt: 'Trim whitespace from all text columns' },
        { label: 'Fix empty cells', desc: 'Fill or remove missing values', prompt: 'Fix empty cells in the data' },
        { label: 'Standardize dates', desc: 'Normalize date formats', prompt: 'Standardize all date columns' },
        { label: 'Normalize text', desc: 'Fix case and encoding', prompt: 'Normalize text to proper case' },
        { label: 'Remove outliers', desc: 'Detect anomalous values', prompt: 'Detect and remove statistical outliers' },
      ],
    },
    {
      title: 'Analysis',
      icon: BarChart3,
      color: 'oklch(0.65 0.15 180)',
      prompts: [
        { label: 'Summarize data', desc: 'Full dataset overview', prompt: 'Summarize my data' },
        { label: 'Find patterns', desc: 'Detect trends & correlations', prompt: 'Find patterns in my data' },
        { label: 'What-if analysis', desc: 'Scenario projections', prompt: 'Run a what-if analysis' },
        { label: 'Column statistics', desc: 'Per-column analysis', prompt: 'Give me statistics for each column' },
      ],
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-5">
      {promptCategories.map((cat) => {
        const Icon = cat.icon;
        return (
          <div key={cat.title}>
            <h3 className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider mb-3 flex items-center gap-2">
              <Icon className="w-3.5 h-3.5" style={{ color: cat.color }} /> {cat.title}
            </h3>
            <div className="space-y-1.5">
              {cat.prompts.map((p) => (
                <button
                  key={p.label}
                  onClick={() => {
                    if (!hasData && cat.title === 'Data Cleaning') {
                      sendCopilotMessage('I want to clean data but have no file loaded. What should I do?');
                      return;
                    }
                    sendCopilotMessage(p.prompt);
                  }}
                  className="w-full text-left p-2.5 rounded-lg hover:bg-[oklch(0.18_0.03_250)] transition-all border border-transparent hover:border-[oklch(0.25_0.03_250/0.3)] group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[oklch(0.80_0.01_250)] group-hover:text-white transition-colors">{p.label}</span>
                    <Zap className="w-3 h-3 text-[oklch(0.35_0.01_250)] group-hover:text-[oklch(0.75_0.18_195)] transition-colors" />
                  </div>
                  <p className="text-[10px] text-[oklch(0.45_0.01_250)] mt-0.5">{p.desc}</p>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ===================== INSIGHTS PANEL =====================
export function InsightsPanel() {
  const { stats, processedData, headers, sendCopilotMessage } = useExcelCopilotStore();
  const hasData = processedData !== null && processedData.length > 0;

  if (!hasData || !stats) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="text-center">
          <BarChart3 className="w-8 h-8 text-[oklch(0.30_0.01_250)] mx-auto mb-2" />
          <p className="text-xs text-[oklch(0.45_0.01_250)]">Upload a file to see insights</p>
        </div>
      </div>
    );
  }

  const completeness = Math.round(((stats.totalCells - stats.missingCells) / stats.totalCells) * 100);
  const uniqueness = Math.round(stats.columns.reduce((sum, c) => sum + (c.unique / stats.totalRows), 0) / stats.totalCols * 100);

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
      {/* Data Quality Score */}
      <div className="p-4 rounded-xl bg-gradient-to-br from-[oklch(0.75_0.18_195/0.08)] to-[oklch(0.65_0.15_180/0.05)] border border-[oklch(0.75_0.18_195/0.15)]">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold text-[oklch(0.75_0.18_195)] uppercase tracking-wider">Data Quality</span>
          <span className="text-lg font-bold text-[oklch(0.75_0.18_195)]">{completeness}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-[oklch(0.18_0.03_250)]">
          <div className="h-full rounded-full bg-gradient-to-r from-[oklch(0.75_0.18_195)] to-[oklch(0.65_0.15_180)]" style={{ width: `${completeness}%` }} />
        </div>
        <p className="text-[10px] text-[oklch(0.55_0.01_250)] mt-2">{stats.missingCells} empty cells out of {stats.totalCells.toLocaleString()}</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-3 rounded-xl bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)]">
          <p className="text-lg font-bold text-white">{stats.totalRows.toLocaleString()}</p>
          <p className="text-[10px] text-[oklch(0.50_0.01_250)]">Total Rows</p>
        </div>
        <div className="p-3 rounded-xl bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)]">
          <p className="text-lg font-bold text-white">{stats.totalCols}</p>
          <p className="text-[10px] text-[oklch(0.50_0.01_250)]">Columns</p>
        </div>
        <div className="p-3 rounded-xl bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)]">
          <p className="text-lg font-bold text-[oklch(0.65_0.22_25)]">{stats.duplicateRows}</p>
          <p className="text-[10px] text-[oklch(0.50_0.01_250)]">Duplicates</p>
        </div>
        <div className="p-3 rounded-xl bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)]">
          <p className="text-lg font-bold text-[oklch(0.65_0.15_180)]">{uniqueness}%</p>
          <p className="text-[10px] text-[oklch(0.50_0.01_250)]">Uniqueness</p>
        </div>
      </div>

      {/* Column Breakdown */}
      <div>
        <h3 className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider mb-3">Column Types</h3>
        <div className="space-y-1.5">
          {stats.columns.map((col) => (
            <div key={col.name} className="flex items-center gap-3 p-2 rounded-lg hover:bg-[oklch(0.18_0.03_250)] transition-colors cursor-pointer"
              onClick={() => sendCopilotMessage(`Tell me about the "${col.name}" column`)}
            >
              <div className={`w-2 h-2 rounded-full shrink-0 ${
                col.type === 'number' ? 'bg-[oklch(0.75_0.18_195)]' :
                col.type === 'date' ? 'bg-[oklch(0.65_0.15_180)]' :
                col.type === 'boolean' ? 'bg-[oklch(0.80_0.12_80)]' :
                'bg-[oklch(0.50_0.01_250)]'
              }`} />
              <span className="text-xs text-[oklch(0.80_0.01_250)] flex-1 truncate">{col.name}</span>
              <span className="text-[10px] font-mono text-[oklch(0.45_0.01_250)]">{col.type}</span>
              <span className="text-[10px] text-[oklch(0.40_0.01_250)]">{col.nonNull}/{col.nonNull + col.nullCount}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Analysis Actions */}
      <div>
        <h3 className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider mb-3">Quick Analysis</h3>
        <div className="flex flex-wrap gap-2">
          {['Summarize data', 'Find duplicates', 'Detect anomalies', 'Column stats'].map((prompt) => (
            <button
              key={prompt}
              onClick={() => sendCopilotMessage(prompt)}
              className="px-3 py-1.5 text-xs rounded-lg bg-[oklch(0.75_0.18_195/0.06)] text-[oklch(0.70_0.02_250)] border border-[oklch(0.75_0.18_195/0.1)] hover:bg-[oklch(0.75_0.18_195/0.12)] hover:text-[oklch(0.75_0.18_195)] transition-all"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ===================== FILES PANEL =====================
export function FilesPanel() {
  const { fileName, fileSize, fileType, stats, processedData, resetData, addMessage } = useExcelCopilotStore();
  const hasData = processedData !== null && processedData.length > 0;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('/api/process-file', { method: 'POST', body: formData });
      if (!res.ok) return;
      const result = await res.json();
      const { setFile, setRawData, setProcessedData, setStats, setFileBuffer, setHeaderRowIndex, setTotalRawRows } = useExcelCopilotStore.getState();
      resetData();
      setFile(file.name, file.size, file.type);
      setRawData(result.data, result.headers);
      setProcessedData(result.data);
      setStats(result.stats);
      const arrayBuf = await file.arrayBuffer();
      setFileBuffer(Array.from(new Uint8Array(arrayBuf)));
      if (result.headerRowIndex !== undefined) setHeaderRowIndex(result.headerRowIndex);
      if (result.totalRawRows) setTotalRawRows(result.totalRawRows);
      addMessage('system', `**${file.name}** loaded. **${result.stats.totalRows} rows** x **${result.stats.totalCols} columns**.`);
    } catch { /* silent */ }
  };

  const formatSize = (bytes: number | null) => {
    if (!bytes) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
      {/* Current File */}
      <div>
        <h3 className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider mb-3">Current File</h3>
        {hasData ? (
          <div className="p-4 rounded-xl bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)]">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[oklch(0.75_0.18_195/0.12)] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5 text-[oklch(0.75_0.18_195)]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">{fileName}</p>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-[10px] text-[oklch(0.50_0.01_250)]">{formatSize(fileSize)}</span>
                  <span className="text-[10px] text-[oklch(0.50_0.01_250)]">{fileType}</span>
                  <span className="text-[10px] text-[oklch(0.50_0.01_250)]">{(stats?.totalRows ?? 0).toLocaleString()} rows</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => { resetData(); addMessage('system', 'File removed. Upload a new one to continue.'); }}
              className="mt-3 w-full py-2 text-xs font-medium rounded-lg bg-[oklch(0.65_0.22_25/0.1)] text-[oklch(0.65_0.22_25)] hover:bg-[oklch(0.65_0.22_25/0.2)] transition-all flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove File
            </button>
          </div>
        ) : (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="p-6 rounded-xl border-2 border-dashed border-[oklch(0.30_0.04_250)] hover:border-[oklch(0.55_0.10_195)] hover:bg-[oklch(0.16_0.02_250/0.5)] transition-all cursor-pointer text-center"
          >
            <Upload className="w-6 h-6 text-[oklch(0.55_0.10_195)] mx-auto mb-2" />
            <p className="text-xs text-[oklch(0.60_0.01_250)]">Click to upload a file</p>
            <input
              ref={fileInputRef}
              type="file" accept=".xlsx,.xls,.csv" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); e.target.value = ''; }}
            />
          </div>
        )}
      </div>

      {/* Upload New */}
      {hasData && (
        <div>
          <h3 className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider mb-3">Upload New File</h3>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full p-3 rounded-xl border border-dashed border-[oklch(0.30_0.04_250)] hover:border-[oklch(0.55_0.10_195)] hover:bg-[oklch(0.16_0.02_250/0.5)] transition-all text-center"
          >
            <Upload className="w-4 h-4 text-[oklch(0.55_0.10_195)] mx-auto mb-1" />
            <p className="text-xs text-[oklch(0.60_0.01_250)]">Replace current file</p>
            <input
              ref={fileInputRef}
              type="file" accept=".xlsx,.xls,.csv" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); e.target.value = ''; }}
            />
          </button>
        </div>
      )}
    </div>
  );
}

// ===================== FILTER POPOVER =====================
export function FilterPopover({ open, onClose, anchorRect }: {
  open: boolean; onClose: () => void; anchorRect: DOMRect | null;
}) {
  const { headers, previewFilters, addPreviewFilter, removePreviewFilter, clearPreviewFilters } = useExcelCopilotStore();
  const [filterCol, setFilterCol] = useState<string>(headers[0] || '');
  const [filterOp, setFilterOp] = useState<string>('contains');
  const [filterVal, setFilterVal] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const applyFilter = () => {
    if (!filterCol) return;
    if (filterOp !== 'not_empty' && filterOp !== 'is_empty' && !filterVal) return;
    addPreviewFilter({ col: filterCol, op: filterOp, val: filterVal });
    setFilterVal('');
    setToast(`Filter applied: ${filterCol} ${filterOp.replace(/_/g, ' ')}${filterVal ? ` "${filterVal}"` : ''}`);
    setTimeout(() => setToast(null), 2000);
  };

  const removeFilter = (idx: number) => {
    removePreviewFilter(idx);
  };

  const clearAllFilters = () => {
    clearPreviewFilters();
    setToast('All filters cleared');
    setTimeout(() => setToast(null), 2000);
  };

  if (!anchorRect) return null;

  return (
    <>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={onClose} />
            <motion.div
              initial={{ opacity: 0, y: -5, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -5, scale: 0.95 }}
              className="fixed z-50 w-80 rounded-xl glass-panel-dark p-4 shadow-xl"
              style={{
                top: anchorRect.bottom + 8,
                left: Math.max(8, anchorRect.right - 320),
              }}
            >
              <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                <Filter className="w-4 h-4 text-[oklch(0.75_0.18_195)]" /> Filter Data
              </h3>

              <div className="space-y-2">
                <select
                  value={filterCol}
                  onChange={(e) => setFilterCol(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs rounded-lg bg-[oklch(0.16_0.02_250)] border border-[oklch(0.25_0.03_250)] text-white focus:outline-none focus:border-[oklch(0.55_0.10_195)]"
                >
                  {headers.map(h => <option key={h} value={h}>{h}</option>)}
                </select>

                <select
                  value={filterOp}
                  onChange={(e) => setFilterOp(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs rounded-lg bg-[oklch(0.16_0.02_250)] border border-[oklch(0.25_0.03_250)] text-white focus:outline-none focus:border-[oklch(0.55_0.10_195)]"
                >
                  <option value="contains">Contains</option>
                  <option value="equals">Equals</option>
                  <option value="starts_with">Starts with</option>
                  <option value="ends_with">Ends with</option>
                  <option value="greater_than">Greater than</option>
                  <option value="less_than">Less than</option>
                  <option value="not_empty">Is not empty</option>
                  <option value="is_empty">Is empty</option>
                </select>

                {filterOp !== 'not_empty' && filterOp !== 'is_empty' && (
                  <input
                    type="text"
                    value={filterVal}
                    onChange={(e) => setFilterVal(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') applyFilter(); }}
                    placeholder="Filter value..."
                    className="w-full h-8 px-2.5 text-xs rounded-lg bg-[oklch(0.16_0.02_250)] border border-[oklch(0.25_0.03_250)] text-white placeholder-[oklch(0.50_0.01_250)] focus:outline-none focus:border-[oklch(0.55_0.10_195)]"
                  />
                )}

                <button
                  onClick={applyFilter}
                  className="w-full h-8 text-xs font-medium rounded-lg bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] hover:bg-[oklch(0.80_0.18_195)] transition-all"
                >
                  Apply Filter
                </button>
              </div>

              {/* Active Filters */}
              {previewFilters.length > 0 && (
                <div className="mt-3 pt-3 border-t border-[oklch(0.25_0.03_250/0.4)]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider">Active Filters</span>
                    <button onClick={clearAllFilters} className="text-[10px] text-[oklch(0.65_0.22_25)] hover:underline">Clear all</button>
                  </div>
                  <div className="space-y-1">
                    {previewFilters.map((f, i) => (
                      <div key={i} className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-[oklch(0.18_0.03_250)] text-xs">
                        <span className="text-[oklch(0.70_0.02_250)]">
                          <span className="text-[oklch(0.75_0.18_195)] font-medium">{f.col}</span>{' '}
                          {f.op.replace('_', ' ')}{f.val ? ` "${f.val}"` : ''}
                        </span>
                        <button onClick={() => removeFilter(i)} className="text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.65_0.22_25)]">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-xl glass-panel text-xs text-[oklch(0.75_0.18_195)] flex items-center gap-2"
          >
            <Check className="w-3.5 h-3.5" /> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ===================== TOAST NOTIFICATION =====================
export function Toast({ message, onClose }: { message: string | null; onClose: () => void }) {
  useEffect(() => {
    if (message) {
      const timer = setTimeout(onClose, 2500);
      return () => clearTimeout(timer);
    }
  }, [message, onClose]);

  return (
    <AnimatePresence>
      {message && (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 30 }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-2.5 rounded-xl glass-panel text-sm text-[oklch(0.75_0.18_195)] flex items-center gap-2 shadow-lg"
        >
          <Check className="w-4 h-4" /> {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Hook for toast
export function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);
  const hideToast = useCallback(() => setToast(null), []);
  return { toast, showToast, hideToast };
}

// Table2 is imported from lucide-react at top
