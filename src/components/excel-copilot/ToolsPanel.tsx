'use client';

import { useState, useCallback } from 'react';
import {
  Scissors,
  Copy,
  Type,
  ArrowDownToLine,
  Trash2,
  Eraser,
  ArrowRightLeft,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { motion, AnimatePresence } from 'framer-motion';

type ToolCategory = 'text' | 'missing' | 'duplicates' | 'transform';

interface Tool {
  id: string;
  label: string;
  description: string;
  icon: React.ElementType;
  category: ToolCategory;
  operation: string;
  needsColumn?: boolean;
}

const TOOLS: Tool[] = [
  {
    id: 'trim',
    label: 'Trim Whitespace',
    description: 'Remove leading, trailing, and extra internal spaces from all text cells',
    icon: Scissors,
    category: 'text',
    operation: 'trim_whitespace',
  },
  {
    id: 'uppercase',
    label: 'Convert to UPPERCASE',
    description: 'Transform all text to uppercase',
    icon: Type,
    category: 'text',
    operation: 'uppercase',
  },
  {
    id: 'lowercase',
    label: 'Convert to lowercase',
    description: 'Transform all text to lowercase',
    icon: Type,
    category: 'text',
    operation: 'lowercase',
  },
  {
    id: 'titlecase',
    label: 'Convert to Title Case',
    description: 'Capitalize the first letter of each word',
    icon: Type,
    category: 'text',
    operation: 'titlecase',
  },
  {
    id: 'clean_nonprint',
    label: 'Remove Non-Printable',
    description: 'Strip non-printable characters and control sequences',
    icon: Eraser,
    category: 'text',
    operation: 'remove_non_printable',
  },
  {
    id: 'fill_mean',
    label: 'Fill Blanks (Mean)',
    description: 'Replace empty numeric values with the column mean',
    icon: ArrowRightLeft,
    category: 'missing',
    operation: 'fill_empty_mean',
    needsColumn: true,
  },
  {
    id: 'fill_median',
    label: 'Fill Blanks (Median)',
    description: 'Replace empty numeric values with the column median',
    icon: ArrowRightLeft,
    category: 'missing',
    operation: 'fill_empty_median',
    needsColumn: true,
  },
  {
    id: 'fill_zero',
    label: 'Fill Blanks (Zero)',
    description: 'Replace empty values with 0',
    icon: ArrowRightLeft,
    category: 'missing',
    operation: 'fill_empty_zero',
    needsColumn: true,
  },
  {
    id: 'fill_forward',
    label: 'Fill Forward',
    description: 'Propagate last valid value to fill blanks below',
    icon: ArrowDownToLine,
    category: 'missing',
    operation: 'fill_empty_forward',
    needsColumn: true,
  },
  {
    id: 'remove_empty',
    label: 'Remove Empty Rows',
    description: 'Delete all rows where every cell is empty',
    icon: Trash2,
    category: 'duplicates',
    operation: 'remove_empty_rows',
  },
  {
    id: 'remove_dupes',
    label: 'Remove Duplicates',
    description: 'Keep only the first occurrence of each unique row',
    icon: Copy,
    category: 'duplicates',
    operation: 'remove_duplicates',
  },
];

const CATEGORIES: { id: ToolCategory; label: string; icon: React.ElementType }[] = [
  { id: 'text', label: 'Text', icon: Type },
  { id: 'missing', label: 'Missing Values', icon: AlertTriangle },
  { id: 'duplicates', label: 'Dedup & Filter', icon: Trash2 },
];

export function ToolsPanel() {
  const [activeCategory, setActiveCategory] = useState<ToolCategory>('text');
  const [selectedColumn, setSelectedColumn] = useState<string>('');
  const [applying, setApplying] = useState<string | null>(null);
  const [recentOps, setRecentOps] = useState<{ id: string; label: string; time: string }[]>([]);

  const {
    processedData,
    headers,
    setProcessedData,
    setStats,
    addCleanupAction,
    addMessage,
    stats,
  } = useExcelCopilotStore();

  const filteredTools = TOOLS.filter((t) => t.category === activeCategory);

  const applyTool = useCallback(
    async (tool: Tool) => {
      if (!processedData) return;
      if (tool.needsColumn && !selectedColumn) {
        addMessage('system', `Please select a column first for **${tool.label}**.`);
        return;
      }

      setApplying(tool.id);

      try {
        const res = await fetch('/api/apply-cleanup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            data: processedData,
            operation: tool.operation,
            options: { column: selectedColumn },
          }),
        });

        const result = await res.json();

        if (result.error) {
          addMessage('system', `Error: ${result.error}`);
          return;
        }

        setProcessedData(result.data);

        // Recompute stats
        const statsRes = await fetch('/api/process-file', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: result.data }),
        });

        addCleanupAction({
          type: tool.operation,
          label: tool.label,
          description: tool.description,
          affectedRows: result.affectedRows,
        });

        addMessage(
          'system',
          `Applied **${tool.label}**: ${result.affectedRows} ${
            result.affectedRows === 1 ? 'row' : 'rows'
          } affected. ${result.data.length} rows remaining.`
        );

        setRecentOps((prev) => [
          { id: tool.id, label: tool.label, time: new Date().toLocaleTimeString() },
          ...prev.slice(0, 4),
        ]);
      } catch {
        addMessage('system', 'Failed to apply operation. Please try again.');
      } finally {
        setApplying(null);
      }
    },
    [processedData, selectedColumn, setProcessedData, setStats, addCleanupAction, addMessage]
  );

  if (!processedData) {
    return (
      <div className="flex items-center justify-center h-full p-8">
        <div className="text-center">
          <Sparkles className="w-8 h-8 text-[oklch(0.30_0.04_250)] mx-auto mb-3" />
          <p className="text-sm text-[oklch(0.45_0.01_250)]">Upload a file to access cleanup tools</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto scrollbar-thin">
      <div className="p-4 space-y-4">
        {/* Column Selector */}
        {TOOLS.some((t) => t.needsColumn) && (
          <div>
            <label className="text-[10px] font-medium text-[oklch(0.55_0.10_195)] uppercase tracking-wider mb-1.5 block">
              Target Column (for column-specific operations)
            </label>
            <select
              value={selectedColumn}
              onChange={(e) => setSelectedColumn(e.target.value)}
              className="w-full h-9 px-3 text-sm rounded-lg bg-[oklch(0.16_0.02_250)] border border-[oklch(0.25_0.03_250)] text-white focus:outline-none focus:border-[oklch(0.55_0.10_195)] transition-colors appearance-none cursor-pointer"
            >
              <option value="">All columns</option>
              {headers.map((h) => (
                <option key={h} value={h}>
                  {h} {stats?.columns.find((c) => c.name === h)?.type ? `(${stats.columns.find((c) => c.name === h)?.type})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Category Tabs */}
        <div className="flex gap-1 p-1 rounded-lg bg-[oklch(0.10_0.015_250)]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 h-8 rounded-md text-xs font-medium transition-all ${
                activeCategory === cat.id
                  ? 'bg-[oklch(0.75_0.18_195/0.15)] text-[oklch(0.75_0.18_195)] shadow-sm'
                  : 'text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.70_0.02_250)]'
              }`}
            >
              <cat.icon className="w-3 h-3" />
              <span className="hidden sm:inline">{cat.label}</span>
            </button>
          ))}
        </div>

        {/* Tool Cards */}
        <div className="grid gap-2">
          <AnimatePresence mode="popLayout">
            {filteredTools.map((tool) => (
              <motion.button
                key={tool.id}
                layout
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                onClick={() => applyTool(tool)}
                disabled={applying === tool.id}
                className={`group w-full text-left p-3 rounded-xl border transition-all ${
                  applying === tool.id
                    ? 'border-[oklch(0.75_0.18_195/0.3)] bg-[oklch(0.75_0.18_195/0.08)]'
                    : 'border-[oklch(0.25_0.03_250)] bg-[oklch(0.12_0.015_250/0.5)] hover:border-[oklch(0.55_0.10_195/0.3)] hover:bg-[oklch(0.16_0.02_250/0.5)]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      applying === tool.id
                        ? 'bg-[oklch(0.75_0.18_195/0.2)]'
                        : 'bg-[oklch(0.20_0.03_250)] group-hover:bg-[oklch(0.75_0.18_195/0.1)]'
                    } transition-colors`}
                  >
                    {applying === tool.id ? (
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                      >
                        <Sparkles className="w-4 h-4 text-[oklch(0.75_0.18_195)]" />
                      </motion.div>
                    ) : (
                      <tool.icon className="w-4 h-4 text-[oklch(0.55_0.10_195)] group-hover:text-[oklch(0.75_0.18_195)] transition-colors" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white group-hover:text-[oklch(0.75_0.18_195)] transition-colors">
                      {tool.label}
                    </p>
                    <p className="text-[11px] text-[oklch(0.50_0.01_250)] mt-0.5 leading-relaxed">
                      {tool.description}
                    </p>
                  </div>
                </div>
              </motion.button>
            ))}
          </AnimatePresence>
        </div>

        {/* Recent Operations */}
        <AnimatePresence>
          {recentOps.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
            >
              <div className="flex items-center gap-1.5 mb-2">
                <Clock className="w-3 h-3 text-[oklch(0.50_0.01_250)]" />
                <span className="text-[10px] font-medium text-[oklch(0.45_0.01_250)] uppercase tracking-wider">Recent Operations</span>
              </div>
              <div className="space-y-1">
                {recentOps.map((op) => (
                  <div
                    key={op.id + op.time}
                    className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[oklch(0.10_0.015_250)] text-[11px]"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3 h-3 text-[oklch(0.65_0.15_180)]" />
                      <span className="text-[oklch(0.70_0.02_250)]">{op.label}</span>
                    </div>
                    <span className="text-[oklch(0.40_0.01_250)] font-mono">{op.time}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
