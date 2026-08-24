'use client';

import { useState, useCallback } from 'react';
import {
  PanelLeftClose,
  PanelLeftOpen,
  MessageSquare,
  Wrench,
  BarChart3,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { FileUploadZone } from '@/components/excel-copilot/FileUploadZone';
import { DataGrid } from '@/components/excel-copilot/DataGrid';
import { ChatPanel } from '@/components/excel-copilot/ChatPanel';
import { ToolsPanel } from '@/components/excel-copilot/ToolsPanel';
import { StatsPanel } from '@/components/excel-copilot/StatsPanel';
import { AIWorkspaceSidebar } from '@/components/excel-copilot/AIWorkspaceSidebar';
import { FormulaBar } from '@/components/excel-copilot/FormulaBar';
import { TopNavBar } from '@/components/excel-copilot/TopNavBar';
import { AuthProvider, SessionBar } from '@/components/auth/AuthPortal';
import { useAuthStore } from '@/lib/auth-store';
import { motion, AnimatePresence } from 'framer-motion';
import type { TabType } from './types';

function ExcelCopilotApp() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('chat');
  const {
    processedData,
    rawData,
    cleanupHistory,
    setRawData,
    setProcessedData,
    addMessage,
    setStats,
    headers,
    fileName,
    isProcessing,
    chatOpen,
  } = useExcelCopilotStore();

  const handleUndo = useCallback(() => {
    if (rawData) {
      setProcessedData(rawData);
      addMessage('system', 'Reverted to original data. All cleanup operations have been undone.');
    }
  }, [rawData, setProcessedData, addMessage]);

  const hasData = processedData !== null && processedData.length > 0;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden">
      {/* Ambient Background Effects */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] rounded-full bg-[oklch(0.75_0.18_195/0.03)] blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] rounded-full bg-[oklch(0.55_0.12_200/0.03)] blur-[100px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-[oklch(0.45_0.10_210/0.02)] blur-[150px]" />
      </div>

      {/* Top Navigation Bar */}
      <TopNavBar />

      {/* Main Content Area */}
      <div className="flex-1 relative z-10 min-h-0 flex">
        {/* AI Workspace Sidebar */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 280, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="h-full border-r border-[oklch(0.25_0.03_250)] glass-panel overflow-hidden shrink-0"
              style={{ width: 280 }}
            >
              <div className="h-full w-[280px]">
                <AIWorkspaceSidebar />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sidebar Toggle */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="absolute z-20 top-3 w-6 h-8 flex items-center justify-center rounded-r-lg bg-[oklch(0.14_0.02_250)] border border-l-0 border-[oklch(0.25_0.03_250)] text-[oklch(0.50_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)] transition-all"
          style={{ left: sidebarOpen ? 280 : 0 }}
        >
          {sidebarOpen ? <PanelLeftClose className="w-3.5 h-3.5" /> : <PanelLeftOpen className="w-3.5 h-3.5" />}
        </button>

        {/* Center: Spreadsheet + Tools/Stats */}
        <div className="flex-1 flex flex-col min-h-0 min-w-0">
          {/* Sub-header with tabs + formula bar */}
          {hasData && <FormulaBar />}

          {/* Content: Grid or Upload */}
          <div className="flex-1 min-h-0 relative">
            {hasData ? (
              <DataGrid />
            ) : (
              <FileUploadZone />
            )}
          </div>
        </div>

        {/* Right: Floating Copilot Chat Panel */}
        <AnimatePresence>
          {chatOpen && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 380, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="h-full border-l border-[oklch(0.25_0.03_250)] glass-panel overflow-hidden shrink-0"
              style={{ width: 380 }}
            >
              <div className="h-full w-[380px]">
                <ChatPanel />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating chat toggle when closed */}
        <AnimatePresence>
          {!chatOpen && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              onClick={() => useExcelCopilotStore.getState().setChatOpen(true)}
              className="absolute bottom-6 right-6 z-30 h-14 w-14 rounded-2xl ai-gradient text-white flex items-center justify-center shadow-lg cyan-glow hover:scale-105 transition-transform"
            >
              <MessageSquare className="w-6 h-6" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden bg-[oklch(0.08_0.01_250/0.95)] backdrop-blur-md border-t border-[oklch(0.25_0.03_250)] flex justify-center gap-6 px-6 py-2 z-30">
        <button
          onClick={() => useExcelCopilotStore.getState().setChatOpen(true)}
          className="flex items-center gap-1.5 text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.75_0.18_195)] transition-colors"
        >
          <MessageSquare className="w-5 h-5" />
          <span className="text-[10px]">Chat</span>
        </button>
        <button
          onClick={() => useExcelCopilotStore.getState().setAIWorkspaceTab('planner')}
          className="flex items-center gap-1.5 text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.75_0.18_195)] transition-colors"
        >
          <Sparkles className="w-5 h-5" />
          <span className="text-[10px]">AI</span>
        </button>
        <button
          onClick={() => useExcelCopilotStore.getState().setAIWorkspaceTab('logs')}
          className="flex items-center gap-1.5 text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.75_0.18_195)] transition-colors"
        >
          <BarChart3 className="w-5 h-5" />
          <span className="text-[10px]">Logs</span>
        </button>
      </nav>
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
