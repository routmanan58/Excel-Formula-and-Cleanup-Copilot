'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send, Bot, User, Sparkles, Copy, Check, Trash2,
  FunctionSquare, Paintbrush, BarChart3, Zap, Shield,
  RotateCcw, ArrowRight, ArrowLeft, Database, Eye, Trash,
  Calendar, Columns3, Table2, TrendingUp, Plus, Upload, FileSpreadsheet,
  X, Download,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

function CodeBlock({ code, language, onApply }: { code: string; language: string; onApply?: () => void }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group my-3 rounded-xl overflow-hidden border border-[oklch(0.25_0.03_250)]">
      <div className="flex items-center justify-between px-4 py-2 bg-[oklch(0.10_0.015_250)] border-b border-[oklch(0.25_0.03_250)]">
        <span className="text-[10px] font-mono font-bold text-[oklch(0.75_0.18_195)] uppercase tracking-wider">{language}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-[10px] text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.75_0.18_195)] transition-colors p-1"
          title="Copy"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div className="p-4 overflow-x-auto scrollbar-thin">
        <code className="text-xs font-mono text-[oklch(0.90_0.01_250)] leading-relaxed whitespace-pre">{code}</code>
      </div>
      {onApply && (
        <div className="px-4 py-2 border-t border-[oklch(0.25_0.03_250/0.3)] flex justify-end">
          <button
            onClick={onApply}
            className="px-3 py-1.5 bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] rounded-lg text-xs font-semibold hover:bg-[oklch(0.80_0.18_195)] hover:shadow-[0_0_15px_oklch(0.75_0.18_195/0.3)] transition-all flex items-center gap-2"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Apply</span>
          </button>
        </div>
      )}
    </div>
  );
}

function MessageBubble({ message, onApplyCode }: { message: { role: string; content: string; timestamp: Date }; onApplyCode?: (code: string) => void }) {
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';

  // Extract code blocks for the Apply button
  const codeBlockRegex = /```(\w*)\n?([\s\S]*?)```/g;
  const codeBlocks: { language: string; code: string }[] = [];
  let match;
  while ((match = codeBlockRegex.exec(message.content)) !== null) {
    codeBlocks.push({ language: match[1] || 'text', code: match[2].trim() });
  }

  const handleApplyCode = (code: string) => {
    if (onApplyCode) onApplyCode(code);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`flex gap-3 ${isUser ? 'justify-end' : ''}`}
    >
      {/* AI Avatar */}
      {!isUser && (
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[oklch(0.75_0.18_195/0.2)] to-[oklch(0.65_0.15_180/0.2)] flex items-center justify-center shrink-0 border border-[oklch(0.25_0.03_250/0.3)]">
          {isSystem ? (
            <Shield className="w-4 h-4 text-[oklch(0.65_0.22_25)]" />
          ) : (
            <Bot className="w-4 h-4 text-[oklch(0.75_0.18_195)]" />
          )}
        </div>
      )}

      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed relative overflow-hidden ${
          isUser
            ? 'bg-[oklch(0.20_0.04_250/0.8)] border border-[oklch(0.30_0.04_250/0.4)] rounded-tr-sm text-[oklch(0.95_0.01_250)]'
            : isSystem
            ? 'bg-[oklch(0.65_0.22_25/0.08)] text-[oklch(0.85_0.01_250)] border border-[oklch(0.65_0.22_25/0.12)] rounded-tl-sm'
            : 'bg-[oklch(0.14_0.02_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)] rounded-tl-sm text-[oklch(0.90_0.01_250)]'
        }`}
      >
        {/* Shimmer effect on AI messages */}
        {!isUser && !isSystem && (
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[oklch(0.75_0.18_195/0.03)] to-transparent w-[200%] -translate-x-1/2 animate-shimmer pointer-events-none" />
        )}

        <div className="relative z-10">
          <ReactMarkdown
            components={{
              h1: ({ children }) => <h1 className="text-lg font-bold text-white mb-2">{children}</h1>,
              h2: ({ children }) => <h2 className="text-base font-bold text-[oklch(0.75_0.18_195)] mt-3 mb-1.5">{children}</h2>,
              h3: ({ children }) => <h3 className="text-sm font-semibold text-white mt-2 mb-1">{children}</h3>,
              p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
              strong: ({ children }) => <strong className="text-white font-semibold">{children}</strong>,
              code: ({ className, children }) => {
                const isInline = !className;
                if (isInline) {
                  return (
                    <code className="px-1.5 py-0.5 rounded-md bg-[oklch(0.22_0.04_250)] text-[oklch(0.75_0.18_195)] text-xs font-mono">
                      {children}
                    </code>
                  );
                }
                const lang = className?.replace('language-', '') || 'text';
                const codeText = String(children).replace(/^\n|\n$/g, '');
                return <CodeBlock code={codeText} language={lang} onApply={() => handleApplyCode(codeText)} />;
              },
              pre: ({ children }) => <>{children}</>,
              ul: ({ children }) => <ul className="list-disc list-inside mb-2 space-y-0.5 text-[oklch(0.80_0.01_250)]">{children}</ul>,
              ol: ({ children }) => <ol className="list-decimal list-inside mb-2 space-y-0.5 text-[oklch(0.80_0.01_250)]">{children}</ol>,
              li: ({ children }) => <li className="text-sm">{children}</li>,
              table: ({ children }) => (
                <div className="overflow-x-auto my-2 rounded-lg border border-[oklch(0.25_0.03_250)]">
                  <table className="w-full text-xs">{children}</table>
                </div>
              ),
              th: ({ children }) => (
                <th className="px-3 py-1.5 text-left bg-[oklch(0.14_0.02_250)] text-[oklch(0.75_0.18_195)] font-medium border-b border-r border-[oklch(0.25_0.03_250)] whitespace-nowrap">
                  {children}
                </th>
              ),
              td: ({ children }) => (
                <td className="px-3 py-1.5 border-b border-r border-[oklch(0.20_0.02_250)] whitespace-nowrap text-[oklch(0.80_0.01_250)]">
                  {children}
                </td>
              ),
              blockquote: ({ children }) => (
                <blockquote className="pl-3 border-l-2 border-[oklch(0.75_0.18_195/0.3)] text-[oklch(0.60_0.01_250)] italic my-2">
                  {children}
                </blockquote>
              ),
              hr: () => <hr className="border-[oklch(0.25_0.03_250)] my-3" />,
            }}
          >
            {message.content}
          </ReactMarkdown>
        </div>

        {/* Copy/Apply buttons for messages with code blocks */}
        {!isUser && !isSystem && codeBlocks.length > 0 && (
          <div className="relative z-10 flex gap-3 mt-3 pt-3 border-t border-[oklch(0.25_0.03_250/0.3)]">
            <button
              onClick={() => navigator.clipboard.writeText(codeBlocks[0].code)}
              className="px-3 py-1.5 bg-[oklch(0.18_0.03_250)] border border-[oklch(0.25_0.03_250/0.4)] rounded-lg text-xs text-[oklch(0.85_0.01_250)] hover:bg-[oklch(0.14_0.02_250)] hover:border-[oklch(0.75_0.18_195/0.3)] transition-colors flex items-center gap-2 shadow-sm"
            >
              <Copy className="w-3.5 h-3.5 text-[oklch(0.75_0.18_195)]" />
              <span>Copy</span>
            </button>
            <button
              onClick={() => handleApplyCode(codeBlocks[0].code)}
              className="px-3 py-1.5 bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] rounded-lg text-xs font-semibold hover:bg-[oklch(0.80_0.18_195)] hover:shadow-[0_0_15px_oklch(0.75_0.18_195/0.3)] transition-all shadow-sm flex items-center gap-2"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Apply</span>
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// Quick action tiles for welcome screen
const QUICK_TILES = [
  { id: 'summarize', label: 'Summarize Data', desc: 'Get a full overview of your dataset', icon: Database, color: 'oklch(0.75 0.18 195)', prompt: 'Summarize my data' },
  { id: 'formulas', label: 'Write Formulas', desc: 'VLOOKUP, IF, SUMIF & more', icon: FunctionSquare, color: 'oklch(0.65 0.15 180)', prompt: 'Generate a VLOOKUP formula' },
  { id: 'cleanup', label: 'Clean Up Data', desc: 'Fix formats, trim, deduplicate', icon: Paintbrush, color: 'oklch(0.80 0.12 80)', prompt: 'Clean the data' },
  { id: 'anomalies', label: 'Find Issues', desc: 'Detect outliers & anomalies', icon: Eye, color: 'oklch(0.70 0.15 200)', prompt: 'Detect anomalies' },
  { id: 'duplicates', label: 'Remove Duplicates', desc: 'Find & handle duplicate rows', icon: Trash, color: 'oklch(0.65 0.22 25)', prompt: 'Find duplicates' },
  { id: 'dates', label: 'Fix Dates', desc: 'Standardize date formats', icon: Calendar, color: 'oklch(0.75 0.15 300)', prompt: 'Fix date formats' },
  { id: 'transform', label: 'Transform Text', desc: 'Split, extract & combine', icon: Columns3, color: 'oklch(0.70 0.12 160)', prompt: 'Extract text from column' },
  { id: 'scenario', label: 'What-If Analysis', desc: 'Projections & forecasting', icon: TrendingUp, color: 'oklch(0.60 0.18 250)', prompt: 'Scenario analysis' },
  { id: 'create', label: 'Create New Sheet', desc: 'Generate Excel from description', icon: FileSpreadsheet, color: 'oklch(0.65 0.18 160)', prompt: 'Create a new spreadsheet' },
];

const QUICK_START_NO_DATA = [
  { icon: FileSpreadsheet, label: 'Create Employee Sheet', prompt: 'Create an employee spreadsheet with 25 rows', color: 'oklch(0.75 0.18 195)' },
  { icon: Sparkles, label: 'What can you do?', prompt: 'What can you do?', color: 'oklch(0.75 0.15 300)' },
  { icon: FunctionSquare, label: 'How does XLOOKUP work?', prompt: 'How does XLOOKUP work?', color: 'oklch(0.65 0.15 180)' },
  { icon: BarChart3, label: 'Create Sales Report', prompt: 'Create a sales report spreadsheet with 30 rows', color: 'oklch(0.65 0.22 25)' },
  { icon: Table2, label: 'Pivot table tutorial', prompt: 'Pivot table tutorial', color: 'oklch(0.70 0.15 200)' },
];

export function ChatPanel() {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    messages, addMessage, setTyping, isTyping, stats, headers,
    processedData, clearMessages, cleanupHistory, rawData,
    setProcessedData, addCleanupAction, addChainLog, setFile, setRawData,
    setStats, setFileBuffer, setHeaderRowIndex, setTotalRawRows, resetData,
    fileName,
  } = useExcelCopilotStore();
  const [generatedExcel, setGeneratedExcel] = useState<{ data: Record<string, unknown>[]; headers: string[]; sheetName: string; prompt: string } | null>(null);

  const hasData = processedData !== null && processedData.length > 0;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  // Ctrl+K to focus input
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        const inputEl = document.getElementById('chat-input') as HTMLInputElement | null;
    if (inputEl) inputEl.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim()) return;
    setInput('');
    addMessage('user', text);
    setTyping(true);
    addChainLog('Intent Parsing', `> Parsed: "${text.trim().slice(0, 60)}${text.length > 60 ? '...' : ''}"`);

    try {
      // Send up to 200 rows of data to API (enough for AI analysis, avoids huge payloads)
      const dataPayload = processedData ? processedData.slice(0, 200) : null;
      const res = await fetch('/api/copilot-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, stats, headers, data: dataPayload }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();
      if (data.error) {
        addMessage('system', `Error: ${data.error}`);
        addChainLog('Error', `> ${data.error}`, 'error');
      } else {
        addMessage('assistant', data.response);
        addChainLog('Response Generated', `> Delivered ${data.response.length} characters`, 'success');

        // Handle generated Excel
        if (data.generatedExcel) {
          setGeneratedExcel({ ...data.generatedExcel, prompt: text });
        }

        // If the response suggests a cleanup operation, auto-apply it
        if (data.operation && processedData) {
          try {
            const cleanupRes = await fetch('/api/apply-cleanup', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ data: processedData, operation: data.operation, options: data.options || {} }),
            });
            if (cleanupRes.ok) {
              const result = await cleanupRes.json();
              setProcessedData(result.data);
              addCleanupAction({
                type: data.operation,
                label: data.operationLabel || data.operation,
                description: `Applied ${data.operation} to dataset`,
                affectedRows: result.affectedRows,
              });
              addMessage('system', `**Applied:** ${data.operationLabel || data.operation} — ${result.affectedRows} rows affected.`);
            }
          } catch { /* silent */ }
        }
      }
    } catch (err) {
      const errorMsg = 'Failed to get a response. Please check your connection and try again.';
      addMessage('system', errorMsg);
      addChainLog('Network Error', `> ${errorMsg}`, 'error');
    } finally {
      setTyping(false);
    }
  }, [addMessage, setTyping, stats, headers, addChainLog, processedData, setProcessedData, addCleanupAction]);

  const handleDownloadExcel = async () => {
    if (!generatedExcel) return;
    try {
      const res = await fetch('/api/create-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(generatedExcel),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${generatedExcel.sheetName.replace(/[^a-zA-Z0-9_\- ]/g, '_')}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
        addMessage('system', `**Downloaded:** ${generatedExcel.sheetName}.xlsx (${generatedExcel.data.length} rows)`);
        setGeneratedExcel(null);
      }
    } catch {
      addMessage('system', 'Failed to download generated Excel.');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleClearChat = () => {
    clearMessages();
  };

  const handleUndo = () => {
    if (rawData) {
      setProcessedData(rawData);
      addCleanupAction({
        type: 'undo_all', label: 'Undo All AI Actions', description: 'Reverted to original data', affectedRows: rawData.length,
      });
      addMessage('system', '**All AI actions undone.** Data reverted to original state.');
      addChainLog('Undo', '> Reverted to original data', 'warning');
    }
  };

  // Plus button: open file upload
  const handlePlusClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    e.target.value = '';

    const formData = new FormData();
    formData.append('file', f);
    setTyping(true);
    try {
      const res = await fetch('/api/process-file', { method: 'POST', body: formData });
      if (!res.ok) { addMessage('system', 'Failed to process file.'); setTyping(false); return; }
      const result = await res.json();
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
    } catch {
      addMessage('system', 'Failed to upload file. Please try again.');
    } finally {
      setTyping(false);
    }
  };

  // Apply code: extract formula or operation and apply
  const handleApplyCode = async (code: string) => {
    if (!processedData) {
      addMessage('system', 'No data loaded. Upload a file first.');
      return;
    }

    // Try to detect if it's a cleanup operation
    const lowerCode = code.toLowerCase();
    let operation = '';
    let options: Record<string, unknown> = {};
    let label = '';

    if (lowerCode.includes('trim') && lowerCode.includes('whitespace')) {
      operation = 'trim_whitespace'; label = 'Trim Whitespace';
    } else if (lowerCode.includes('remove') && lowerCode.includes('duplicate')) {
      operation = 'remove_duplicates'; label = 'Remove Duplicates';
    } else if (lowerCode.includes('uppercase')) {
      operation = 'uppercase'; label = 'Convert to Uppercase';
    } else if (lowerCode.includes('lowercase')) {
      operation = 'lowercase'; label = 'Convert to Lowercase';
    } else if (lowerCode.includes('title') && lowerCode.includes('case')) {
      operation = 'titlecase'; label = 'Convert to Title Case';
    } else if (lowerCode.includes('remove') && lowerCode.includes('empty')) {
      operation = 'remove_empty_rows'; label = 'Remove Empty Rows';
    } else if (lowerCode.includes('non-printable')) {
      operation = 'remove_non_printable'; label = 'Remove Non-Printable Characters';
    }

    if (operation) {
      setTyping(true);
      addMessage('user', `Apply: ${label}`);
      try {
        const res = await fetch('/api/apply-cleanup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: processedData, operation, options }),
        });
        if (res.ok) {
          const result = await res.json();
          setProcessedData(result.data);
          addCleanupAction({ type: operation, label, description: `Applied ${label}`, affectedRows: result.affectedRows });
          addMessage('assistant', `**${label}** applied successfully. **${result.affectedRows} rows** affected.`);
        } else {
          addMessage('system', `Failed to apply operation: ${label}`);
        }
      } catch {
        addMessage('system', `Network error applying: ${label}`);
      } finally {
        setTyping(false);
      }
    } else {
      // For formulas or unrecognized code, copy to clipboard and show info
      await navigator.clipboard.writeText(code);
      addMessage('system', `Code copied to clipboard. Paste it into Excel to use the formula.`);
    }
  };

  return (
    <div className="flex flex-col h-full relative">
      {/* Hidden file input for Plus button */}
      <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} />

      {/* Chat Header with Back */}
      <div className="h-10 border-b border-[oklch(0.25_0.03_250/0.3)] flex items-center justify-between px-4 bg-[oklch(0.10_0.015_250/0.6)] shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[oklch(0.75_0.18_195)]" />
          <span className="text-xs font-bold text-[oklch(0.70_0.02_250)]">AI Copilot</span>
          {hasData && (
            <span className="text-[10px] text-[oklch(0.45_0.01_250)] ml-1">
              {processedData!.length} rows loaded
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {hasData && (
            <button
              onClick={resetData}
              className="flex items-center gap-1 px-2 py-1 text-[11px] text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.65_0.22_25)] hover:bg-[oklch(0.18_0.03_250)] rounded transition-colors"
              title="Clear data"
            >
              <ArrowLeft className="w-3 h-3" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
          {messages.length > 0 && (
            <button
              onClick={handleClearChat}
              className="flex items-center gap-1 px-2 py-1 text-[11px] text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.65_0.22_25)] hover:bg-[oklch(0.18_0.03_250)] rounded transition-colors"
              title="Clear chat"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* ===== Messages Area ===== */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-6 space-y-6 pb-28 lg:pb-6">

        {/* Generated Excel Download Banner */}
      {generatedExcel && (
        <motion.div
          initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          className="mx-6 mt-3 p-4 rounded-xl bg-gradient-to-r from-[oklch(0.20_0.06_160)] to-[oklch(0.18_0.05_195)] border border-[oklch(0.65_0.18_160/0.3)]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[oklch(0.65_0.18_160/0.15)] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5 text-[oklch(0.65_0.18_160)]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Excel Generated</p>
                <p className="text-xs text-[oklch(0.70_0.02_250)]">{generatedExcel.sheetName} — {generatedExcel.data.length} rows x {generatedExcel.headers.length} columns</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadExcel}
                className="px-4 py-2 bg-[oklch(0.65_0.18_160)] text-[oklch(0.08_0.01_250)] rounded-lg text-xs font-semibold hover:bg-[oklch(0.70_0.18_160)] hover:shadow-[0_0_15px_oklch(0.65_0.18_160/0.3)] transition-all flex items-center gap-2"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Download .xlsx</span>
              </button>
              <button
                onClick={() => setGeneratedExcel(null)}
                className="p-2 text-[oklch(0.50_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)] rounded-lg transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* ===== WELCOME STATE (no messages yet) ===== */}
        {messages.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="flex flex-col gap-5"
          >
            <div className="flex justify-center">
              <span className="px-3 py-1 bg-[oklch(0.14_0.02_250)] rounded-full text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider border border-[oklch(0.25_0.03_250/0.3)]">
                Today
              </span>
            </div>

            <div className="text-center py-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[oklch(0.75_0.18_195/0.15)] to-[oklch(0.65_0.15_180/0.15)] flex items-center justify-center mx-auto mb-3 cyan-glow">
                <Sparkles className="w-6 h-6 text-[oklch(0.75_0.18_195)]" />
              </div>
              <h2 className="text-lg font-bold text-white mb-1">Excel Copilot</h2>
              <p className="text-sm text-[oklch(0.55_0.01_250)]">
                {hasData
                  ? `${processedData!.length} rows, ${headers.length} columns loaded`
                  : 'Ask about formulas, cleanup, or upload data'}
              </p>
            </div>

            {hasData ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 max-w-2xl mx-auto">
                {QUICK_TILES.map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <motion.button
                      key={tile.id}
                      onClick={() => sendMessage(tile.prompt)}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      className="flex flex-col items-center gap-2 p-4 rounded-xl text-left transition-all group cursor-pointer bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)] hover:border-[oklch(0.75_0.18_195/0.2)]"
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'oklch(0.18 0.03 250 / 0.8)'; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'oklch(0.10 0.015 250 / 0.6)'; }}
                    >
                      <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: tile.color.replace(')', ' / 0.12)') }}>
                        <Icon className="w-5 h-5" style={{ color: tile.color }} />
                      </div>
                      <span className="text-xs font-semibold text-[oklch(0.85_0.01_250)] group-hover:text-white transition-colors leading-tight text-center">
                        {tile.label}
                      </span>
                      <span className="text-[10px] text-[oklch(0.45_0.01_250)] leading-tight text-center">
                        {tile.desc}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2 max-w-md mx-auto w-full">
                <p className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider px-1">Quick Start</p>
                {QUICK_START_NO_DATA.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      onClick={() => sendMessage(item.prompt)}
                      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-[oklch(0.75_0.18_195/0.05)] transition-all text-left group border border-transparent hover:border-[oklch(0.25_0.03_250/0.4)]"
                    >
                      <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: item.color.replace(')', ' / 0.1)') }}>
                        <Icon className="w-5 h-5" style={{ color: item.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium text-[oklch(0.80_0.01_250)] group-hover:text-white transition-colors block">
                          {item.label}
                        </span>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[oklch(0.35_0.01_250)] group-hover:text-[oklch(0.75_0.18_195)] transition-colors shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}

            {!hasData && (
              <div className="flex items-center justify-center gap-2 text-xs text-[oklch(0.40_0.01_250)] py-2">
                <Zap className="w-3.5 h-3.5" />
                <span>Upload a spreadsheet to unlock full analysis</span>
              </div>
            )}
          </motion.div>
        )}

        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} onApplyCode={handleApplyCode} />
        ))}

        <AnimatePresence>
          {isTyping && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[oklch(0.75_0.18_195/0.2)] to-[oklch(0.65_0.15_180/0.2)] flex items-center justify-center shrink-0 border border-[oklch(0.25_0.03_250/0.3)] opacity-50">
                <Bot className="w-4 h-4 text-[oklch(0.75_0.18_195)]" />
              </div>
              <div className="bg-[oklch(0.14_0.02_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)] rounded-2xl rounded-tl-sm py-3 px-4 flex items-center gap-1.5 h-10 w-16 justify-center">
                <div className="w-1.5 h-1.5 bg-[oklch(0.75_0.18_195/0.6)] rounded-full pulse-cyan" />
                <div className="w-1.5 h-1.5 bg-[oklch(0.75_0.18_195/0.6)] rounded-full pulse-cyan" style={{ animationDelay: '0.3s' }} />
                <div className="w-1.5 h-1.5 bg-[oklch(0.75_0.18_195/0.6)] rounded-full pulse-cyan" style={{ animationDelay: '0.6s' }} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Action bar when data is loaded and has messages */}
      <AnimatePresence>
        {hasData && messages.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="shrink-0 overflow-hidden border-t border-[oklch(0.20_0.02_250/0.4)]"
          >
            <div className="px-6 py-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 mb-1">
                <Sparkles className="w-3 h-3 text-[oklch(0.75_0.18_195)]" />
                <span className="text-[10px] font-bold text-[oklch(0.55_0.10_195)] uppercase tracking-wider">Actions</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {['Summarize data', 'Analyze column', 'Find correlations', 'Show top 10', 'Distribution', 'Detect anomalies', 'Create pivot', 'Create new sheet'].map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => sendMessage(prompt)}
                    className="px-3 py-1.5 text-xs rounded-lg bg-[oklch(0.75_0.18_195/0.06)] text-[oklch(0.70_0.02_250)] border border-[oklch(0.75_0.18_195/0.1)] hover:bg-[oklch(0.75_0.18_195/0.12)] hover:text-[oklch(0.75_0.18_195)] hover:border-[oklch(0.75_0.18_195/0.2)] transition-all"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input Bar */}
      <div className="lg:relative absolute bottom-0 left-0 right-0 z-20 p-6 pt-0 lg:p-0 lg:pt-0">
        <div className="max-w-3xl mx-auto">
          <div className="relative flex items-center gap-2 rounded-2xl glass-panel p-2 transition-all focus-within:cyan-border-glow group hover:border-[oklch(0.75_0.18_195/0.3)]">
            <div className="absolute inset-0 shadow-[0_0_15px_oklch(0.75_0.18_195/0.08)] group-hover:shadow-[0_0_20px_oklch(0.75_0.18_195/0.15)] transition-shadow pointer-events-none rounded-2xl" />

            {/* Plus button - opens file upload */}
            <button
              onClick={handlePlusClick}
              className="p-2 text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.75_0.18_195)] transition-colors relative z-10"
              title="Upload file"
            >
              <Plus className="w-5 h-5" />
            </button>

            <input
              id="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={hasData ? 'Ask a formula or request a cleaning task...' : 'Ask me anything about Excel...'}
              type="text"
              className="flex-1 bg-transparent text-sm text-white placeholder-[oklch(0.45_0.01_250)] focus:outline-none py-3 px-2 relative z-10"
            />

            <button
              onClick={() => sendMessage(input)}
              disabled={!input.trim() || isTyping}
              className="p-2.5 bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] rounded-xl hover:bg-[oklch(0.80_0.18_195)] hover:shadow-[0_0_15px_oklch(0.75_0.18_195/0.3)] transition-all shadow-sm ml-1 flex items-center justify-center relative z-10 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between mt-2 px-2">
            <p className="text-[10px] text-[oklch(0.40_0.01_250)]">
              {hasData ? 'AI-powered formulas, analysis & data insights' : 'Type a question or upload a file to get started'}
            </p>
            <div className="flex items-center gap-2">
              {hasData && messages.length > 0 && (
                <button
                  onClick={async () => {
                    try {
                      const { processedData: pd, headers: hd, fileName: fn } = useExcelCopilotStore.getState();
                      if (!pd) return;
                      const res = await fetch('/api/export-file', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ data: pd, headers: hd, fileName: fn || 'data', format: 'xlsx' }),
                      });
                      if (res.ok) {
                        const blob = await res.blob();
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${(fn || 'data').replace(/\.[^.]+$/, '')}_cleaned.xlsx`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }
                    } catch { /* silent */ }
                  }}
                  className="text-[10px] text-[oklch(0.75_0.18_195)] hover:text-[oklch(0.80_0.18_195)] transition-colors flex items-center gap-1 font-medium"
                >
                  <Download className="w-3 h-3" />
                  <span>Export</span>
                </button>
              )}
              {cleanupHistory.length > 0 && (
                <button
                  onClick={handleUndo}
                  className="text-[10px] text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.65_0.22_25)] transition-colors flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Undo</span>
                </button>
              )}
              {messages.length > 0 && (
                <button
                  onClick={handleClearChat}
                  className="text-[10px] text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.65_0.22_25)] transition-colors flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
