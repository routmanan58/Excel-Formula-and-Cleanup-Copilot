'use client';

import { useExcelCopilotStore } from '@/lib/store';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Rows3,
  Columns3,
  AlertTriangle,
  Copy,
  Hash,
  Type,
  Calendar,
  ToggleLeft,
  CircleDot,
  CircleOff,
} from 'lucide-react';

const TYPE_ICONS: Record<string, { icon: React.ElementType; color: string }> = {
  string: { icon: Type, color: 'oklch(0.75 0.18 195)' },
  number: { icon: Hash, color: 'oklch(0.65 0.15 180)' },
  date: { icon: Calendar, color: 'oklch(0.70 0.15 200)' },
  boolean: { icon: ToggleLeft, color: 'oklch(0.80 0.12 80)' },
  mixed: { icon: CircleDot, color: 'oklch(0.65 0.22 25)' },
  empty: { icon: CircleOff, color: 'oklch(0.40 0.01 250)' },
};

export function StatsPanel() {
  const { stats, headers } = useExcelCopilotStore();

  if (!stats) {
    return (
      <div className="flex items-center justify-center h-full p-8">
        <div className="text-center">
          <BarChart3 className="w-8 h-8 text-[oklch(0.30_0.04_250)] mx-auto mb-3" />
          <p className="text-sm text-[oklch(0.45_0.01_250)]">Upload a file to view data statistics</p>
        </div>
      </div>
    );
  }

  const missingPct = ((stats.missingCells / stats.totalCells) * 100).toFixed(1);
  const dupPct = stats.totalRows > 0 ? ((stats.duplicateRows / stats.totalRows) * 100).toFixed(1) : '0';
  const fillRate = (100 - parseFloat(missingPct)).toFixed(1);

  const qualityColor =
    parseFloat(missingPct) > 25
      ? 'oklch(0.65 0.22 25)'
      : parseFloat(missingPct) > 10
      ? 'oklch(0.80 0.18 85)'
      : 'oklch(0.65 0.15 160)';
  const qualityLabel =
    parseFloat(missingPct) > 25 ? 'Poor' : parseFloat(missingPct) > 10 ? 'Fair' : 'Good';

  const typeDistribution = stats.columns.reduce<Record<string, number>>((acc, col) => {
    acc[col.type] = (acc[col.type] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="h-full overflow-y-auto scrollbar-thin p-4 space-y-5">
      {/* Overview Cards */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Total Rows', value: stats.totalRows.toLocaleString(), icon: Rows3 },
          { label: 'Columns', value: stats.totalCols, icon: Columns3 },
          { label: 'Missing Cells', value: `${stats.missingCells} (${missingPct}%)`, icon: AlertTriangle },
          { label: 'Duplicate Rows', value: `${stats.duplicateRows} (${dupPct}%)`, icon: Copy },
        ].map((card) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-3 rounded-xl glass-panel-light"
          >
            <card.icon className="w-4 h-4 text-[oklch(0.55_0.10_195)] mb-1.5" />
            <p className="text-lg font-bold text-white">{card.value}</p>
            <p className="text-[10px] text-[oklch(0.50_0.01_250)] uppercase tracking-wider mt-0.5">{card.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Data Quality Score */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="p-4 rounded-xl glass-panel-light"
      >
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-medium text-[oklch(0.70_0.02_250)]">Data Quality</span>
          <span
            className="text-xs font-semibold px-2 py-0.5 rounded-full"
            style={{
              color: qualityColor,
              backgroundColor: `${qualityColor}15`,
              border: `1px solid ${qualityColor}25`,
            }}
          >
            {qualityLabel}
          </span>
        </div>
        <div className="h-2 rounded-full bg-[oklch(0.18_0.02_250)] overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${fillRate}%` }}
            transition={{ duration: 1, ease: 'easeOut' }}
            className="h-full rounded-full"
            style={{ backgroundColor: qualityColor }}
          />
        </div>
        <p className="text-[11px] text-[oklch(0.50_0.01_250)] mt-2">
          {fillRate}% fill rate · {stats.missingCells} cells need attention
        </p>
      </motion.div>

      {/* Type Distribution */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="p-4 rounded-xl glass-panel-light"
      >
        <span className="text-xs font-medium text-[oklch(0.70_0.02_250)] block mb-3">Column Types</span>
        <div className="flex flex-wrap gap-2">
          {Object.entries(typeDistribution).map(([type, count]) => {
            const info = TYPE_ICONS[type] || TYPE_ICONS.string;
            return (
              <div
                key={type}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border"
                style={{
                  borderColor: `${info.color}20`,
                  backgroundColor: `${info.color}08`,
                }}
              >
                <info.icon className="w-3 h-3" style={{ color: info.color }} />
                <span className="text-[11px] font-medium capitalize" style={{ color: info.color }}>
                  {type}
                </span>
                <span className="text-[11px] text-[oklch(0.50_0.01_250)]">{count}</span>
              </div>
            );
          })}
        </div>
      </motion.div>

      {/* Column Details */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <span className="text-xs font-medium text-[oklch(0.70_0.02_250)] block mb-3">Column Analysis</span>
        <div className="space-y-2">
          {stats.columns.map((col, i) => {
            const info = TYPE_ICONS[col.type] || TYPE_ICONS.string;
            const fillPct = stats.totalRows > 0 ? ((col.nonNull / stats.totalRows) * 100).toFixed(0) : '100';
            return (
              <motion.div
                key={col.name}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.04 }}
                className="p-3 rounded-xl glass-panel-light group hover:border-[oklch(0.75_0.18_195/0.2)] transition-all"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <info.icon className="w-3.5 h-3.5 shrink-0" style={{ color: info.color }} />
                    <span className="text-xs font-semibold text-white truncate">{col.name}</span>
                  </div>
                  <span className="text-[10px] text-[oklch(0.50_0.01_250)] shrink-0 font-mono">
                    {col.unique} unique
                  </span>
                </div>

                <div className="h-1.5 rounded-full bg-[oklch(0.18_0.02_250)] overflow-hidden mb-1.5">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${fillPct}%` }}
                    transition={{ duration: 0.8, delay: 0.3 + i * 0.04 }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: info.color }}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-[oklch(0.45_0.01_250)]">
                    {col.nonNull}/{stats.totalRows} filled ({fillPct}%)
                  </span>
                  {col.nullCount > 0 && (
                    <span className="text-[10px] text-[oklch(0.65_0.22_25)]">
                      {col.nullCount} nulls
                    </span>
                  )}
                </div>

                {col.sampleValues.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {col.sampleValues.map((v, j) => (
                      <span
                        key={j}
                        className="px-1.5 py-0.5 text-[10px] rounded bg-[oklch(0.18_0.02_250)] text-[oklch(0.60_0.01_250)] max-w-[120px] truncate"
                        title={v}
                      >
                        {v}
                      </span>
                    ))}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
