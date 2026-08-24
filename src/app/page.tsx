'use client';

import { useState, useCallback } from 'react';
import { PanelLeftClose, PanelLeftOpen, MessageSquare, Wrench, BarChart3, Sparkles, RotateCcw } from 'lucide-react';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '@/components/ui/resizable';
import { useExcelCopilotStore } from '@/lib/store';
import { FileUploadZone } from '@/components/excel-copilot/FileUploadZone';
import { DataGrid } from '@/components/excel-copilot/DataGrid';
import { ChatPanel } from '@/components/excel-copilot/ChatPanel';
import { ToolsPanel } from '@/components/excel-copilot/ToolsPanel';
import { StatsPanel } from '@/components/excel-copilot/StatsPanel';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { AuthPortal, SessionBar } from '@/components/auth/AuthPortal';
import { useAuthStore } from '@/lib/auth-store';
import { motion, AnimatePresence } from 'framer-motion';
import type { TabType } from './types';

function ExcelCopilotApp() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('chat');
  const { processedData, rawData, cleanupHistory, setRawData, setProcessedData, addMessage, setStats, headers, fileName, isProcessing } = useExcelCopilotStore();

  const handleUndo = useCallback(() => {
    if (rawData) {
      setProcessedData(rawData);
      addMessage('system', 'Reverted to original data. All cleanup operations have been undone.');
    }
  }, [rawData, setProcessedData, addMessage]);

  const tabs: { id: TabType; label: string; icon: React.ElementType }[] = [
    { id: 'chat', label: 'Copilot', icon: MessageSquare },
    { id: 'tools', label: 'Tools', icon: Wrench },
    { id: 'stats', label: 'Statistics', icon: BarChart3 },
  ];

  const hasData = processedData !== null && processedData.length > 0;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden">
      {/* Ambient Background Effects */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] rounded-full bg-[oklch(0.75_0.18_195/0.03)] blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] rounded-full bg-[oklch(0.55_0.12_200/0.03)] blur-[100px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-[oklch(0.45_0.10_210/0.02)] blur-[150px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 h-14 border-b border-[oklch(0.25_0.03_250)] flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[oklch(0.60_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)] transition-all"
          >
            {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[oklch(0.75_0.18_195/0.15)] flex items-center justify-center cyan-glow">
              <Sparkles className="w-4 h-4 text-[oklch(0.75_0.18_195)]" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white tracking-tight leading-none">
                Excel Copilot
              </h1>
              <p className="text-[10px] text-[oklch(0.50_0.01_250)] leading-none mt-0.5">
                Formula & Cleanup Assistant
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasData && (
            <>
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[oklch(0.50_0.01_250)]">
                <span className="px-2 py-0.5 rounded bg-[oklch(0.22_0.04_250)] font-mono">{processedData.length} rows</span>
                <span className="px-2 py-0.5 rounded bg-[oklch(0.22_0.04_250)] font-mono">{headers.length} cols</span>
              </div>
              {cleanupHistory.length > 0 && (
                <button
                  onClick={handleUndo}
                  className="h-8 px-3 text-xs font-medium rounded-lg text-[oklch(0.60_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)] border border-[oklch(0.25_0.03_250)] transition-all flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Undo All</span>
                </button>
              )}
            </>
          )}
          <div className={`w-2 h-2 rounded-full ${isProcessing ? 'bg-[oklch(0.80_0.18_85)] pulse-cyan' : 'bg-[oklch(0.65_0.15_160)]'}`} />
          <SessionBar />
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 relative z-10 min-h-0">
        <ResizablePanelGroup direction="horizontal" className="h-full">
          {/* Sidebar */}
          <AnimatePresence>
            {sidebarOpen && (
              <ResizablePanel
                defaultSize={28}
                minSize={22}
                maxSize={40}
                order={1}
                className="flex flex-col"
              >
                <motion.div
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: 'auto', opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="h-full flex flex-col border-r border-[oklch(0.25_0.03_250)] glass-panel"
                >
                  {/* Sidebar Tabs */}
                  <div className="flex items-center border-b border-[oklch(0.25_0.03_250)] shrink-0">
                    {tabs.map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex-1 flex items-center justify-center gap-1.5 h-10 text-xs font-medium transition-all relative ${
                          activeTab === tab.id
                            ? 'text-[oklch(0.75_0.18_195)]'
                            : 'text-[oklch(0.45_0.01_250)] hover:text-[oklch(0.60_0.01_250)]'
                        }`}
                      >
                        <tab.icon className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{tab.label}</span>
                        {activeTab === tab.id && (
                          <motion.div
                            layoutId="sidebar-tab-indicator"
                            className="absolute bottom-0 left-2 right-2 h-0.5 bg-[oklch(0.75_0.18_195)] rounded-full"
                            transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                          />
                        )}
                      </button>
                    ))}
                  </div>

                  {/* Sidebar Content */}
                  <div className="flex-1 min-h-0">
                    <AnimatePresence mode="wait">
                      {activeTab === 'chat' && (
                        <motion.div
                          key="chat"
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -10 }}
                          transition={{ duration: 0.15 }}
                          className="h-full"
                        >
                          <ChatPanel />
                        </motion.div>
                      )}
                      {activeTab === 'tools' && (
                        <motion.div
                          key="tools"
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -10 }}
                          transition={{ duration: 0.15 }}
                          className="h-full"
                        >
                          <ToolsPanel />
                        </motion.div>
                      )}
                      {activeTab === 'stats' && (
                        <motion.div
                          key="stats"
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -10 }}
                          transition={{ duration: 0.15 }}
                          className="h-full"
                        >
                          <StatsPanel />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.div>
              </ResizablePanel>
            )}
          </AnimatePresence>

          <ResizableHandle className="w-px bg-[oklch(0.25_0.03_250)] hover:bg-[oklch(0.55_0.10_195)] transition-colors active:bg-[oklch(0.75_0.18_195)]" />

          {/* Main Data Area */}
          <ResizablePanel defaultSize={72} minSize={50} order={2}>
            <div className="h-full flex flex-col">
              {hasData ? (
                <DataGrid />
              ) : (
                <FileUploadZone />
              )}
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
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
