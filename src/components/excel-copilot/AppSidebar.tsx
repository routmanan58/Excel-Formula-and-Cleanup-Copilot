'use client';

import { useState } from 'react';
import {
  Home,
  History,
  Zap,
  BarChart3,
  FileSpreadsheet,
  Settings,
  User,
  Upload,
  DollarSign,
  Paintbrush,
  Scissors,
  FunctionSquare,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { SessionBar } from '@/components/auth/AuthPortal';
import { motion } from 'framer-motion';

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

export function AppSidebar() {
  const {
    fileName,
    stats,
    processedData,
    cleanupHistory,
    addMessage,
    setChatOpen,
    resetData,
  } = useExcelCopilotStore();

  const hasData = processedData !== null && processedData.length > 0;
  const [activeNav, setActiveNav] = useState('home');

  const handleExport = async () => {
    if (!processedData || !hasData) return;
    const { headers } = useExcelCopilotStore.getState();
    try {
      const res = await fetch('/api/export-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: processedData,
          headers,
          fileName: fileName || 'data',
          format: 'xlsx',
        }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(fileName || 'data').replace(/\.[^.]+$/, '')}_cleaned.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch { /* silent */ }
  };

  return (
    <aside className="hidden md:flex fixed left-0 top-0 h-full flex-col p-4 z-40 w-[300px] border-r border-[oklch(0.25_0.03_250/0.4)] glass-panel overflow-y-auto scrollbar-thin">
      {/* Logo */}
      <div className="mb-6">
        <h1 className="text-xl font-bold ai-gradient-text tracking-tight">Excel Copilot</h1>
      </div>

      {/* Current Workbook Card */}
      <div className="mb-6 p-4 rounded-xl bg-[oklch(0.10_0.015_250/0.6)] border border-[oklch(0.25_0.03_250/0.3)] relative overflow-hidden group hover:border-[oklch(0.75_0.18_195/0.3)] transition-colors cursor-pointer">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2 text-[oklch(0.75_0.18_195)]">
            <FileSpreadsheet className="w-4 h-4" />
            <h2 className="text-sm font-semibold">Current Workbook</h2>
          </div>
        </div>
        <p className="text-sm text-white mb-1 font-bold truncate">
          {fileName || 'No file loaded'}
        </p>
        <p className="text-xs text-[oklch(0.55_0.01_250)]">
          {hasData ? `${stats?.totalRows.toLocaleString() || '0'} Rows \u2022 ${stats?.totalCols || '0'} Cols` : 'Upload to get started'}
        </p>
        {hasData && (
          <button
            onClick={handleExport}
            className="mt-3 w-full py-2 bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] rounded-lg text-xs font-semibold hover:bg-[oklch(0.80_0.18_195)] transition-colors flex items-center justify-center gap-2"
          >
            <span>Export Cleaned Data</span>
            <Upload className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 flex flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveNav(item.id)}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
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

      {/* Quick Prompts */}
      <div className="mt-6 mb-4">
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
                  if (hasData) addMessage('user', item.prompt);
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
      <div className="mt-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[10px] font-bold text-[oklch(0.50_0.01_250)] uppercase tracking-wider">
            Formula History
          </h3>
        </div>
        {cleanupHistory.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {cleanupHistory.slice(0, 5).map((action) => (
              <div
                key={action.id}
                className="group flex items-center justify-between p-2 rounded-lg hover:bg-[oklch(0.18_0.03_250)] transition-colors cursor-pointer border border-transparent hover:border-[oklch(0.25_0.03_250/0.3)]"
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

      {/* Bottom Actions */}
      <div className="mt-auto pt-4 border-t border-[oklch(0.25_0.03_250/0.3)] flex flex-col gap-1">
        <button className="flex items-center gap-3 px-3 py-2 text-xs text-[oklch(0.55_0.01_250)] hover:bg-[oklch(0.18_0.03_250)] hover:text-[oklch(0.85_0.01_250)] transition-all rounded-lg">
          <Settings className="w-4 h-4" />
          <span>Settings</span>
        </button>
        <SessionBar />
      </div>
    </aside>
  );
}
