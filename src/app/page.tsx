'use client';

import { useState } from 'react';
import {
  PanelLeftClose,
  PanelLeftOpen,
  MessageSquare,
  BarChart3,
  Sparkles,
  GripVertical,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { FileUploadZone } from '@/components/excel-copilot/FileUploadZone';
import { DataGrid } from '@/components/excel-copilot/DataGrid';
import { ChatPanel } from '@/components/excel-copilot/ChatPanel';
import { AIWorkspaceSidebar } from '@/components/excel-copilot/AIWorkspaceSidebar';
import { FormulaBar } from '@/components/excel-copilot/FormulaBar';
import { TopNavBar } from '@/components/excel-copilot/TopNavBar';
import { AuthPortal } from '@/components/auth/AuthPortal';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { useAuthStore } from '@/lib/auth-store';
import { motion, AnimatePresence } from 'framer-motion';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '@/components/ui/resizable';

function ExcelCopilotApp() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const {
    processedData,
    chatOpen,
  } = useExcelCopilotStore();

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

      {/* Main Content Area — 50/50 split between data and copilot */}
      <div className="flex-1 relative z-10 min-h-0">
        <ResizablePanelGroup direction="horizontal" className="h-full">

          {/* ===== LEFT PANEL: Data / Upload ===== */}
          <ResizablePanel defaultSize={50} minSize={30} className="relative">
            <div className="h-full flex flex-col">
              {/* Formula bar (only when data loaded) */}
              {hasData && <FormulaBar />}

              {/* Content: Grid or Upload */}
              <div className="flex-1 min-h-0 relative">
                {hasData ? <DataGrid /> : <FileUploadZone />}
              </div>
            </div>

            {/* AI Workspace Sidebar — overlay, not part of the split */}
            <AnimatePresence>
              {sidebarOpen && (
                <motion.div
                  initial={{ x: -280, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -280, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="absolute top-0 left-0 h-full w-[280px] z-30 border-r border-[oklch(0.25_0.03_250)] glass-panel overflow-hidden"
                >
                  <AIWorkspaceSidebar />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Sidebar Toggle — always accessible */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="absolute z-40 top-3 left-3 h-8 w-8 flex items-center justify-center rounded-lg glass-panel text-[oklch(0.50_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)] transition-all"
            >
              {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
            </button>
          </ResizablePanel>

          {/* ===== DRAG HANDLE — Arctic themed ===== */}
          <ResizableHandle className="w-[5px] bg-[oklch(0.18_0.03_250)] hover:bg-[oklch(0.75_0.18_195/0.3)] active:bg-[oklch(0.75_0.18_195/0.5)] transition-colors relative group">
            <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <div className="flex flex-col gap-1 py-8">
                <GripVertical className="w-3.5 h-3.5 text-[oklch(0.55_0.10_195)]" />
              </div>
            </div>
          </ResizableHandle>

          {/* ===== RIGHT PANEL: AI Copilot Chat ===== */}
          <ResizablePanel defaultSize={50} minSize={30} className="relative">
            {chatOpen ? (
              <div className="h-full border-l border-[oklch(0.30_0.05_250/0.4)] glass-panel overflow-hidden">
                <ChatPanel />
              </div>
            ) : (
              <div className="h-full flex items-center justify-center">
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  onClick={() => useExcelCopilotStore.getState().setChatOpen(true)}
                  className="h-14 w-14 rounded-2xl ai-gradient text-white flex items-center justify-center shadow-xl cyan-glow hover:scale-110 transition-transform"
                >
                  <MessageSquare className="w-6 h-6" />
                </motion.button>
              </div>
            )}
          </ResizablePanel>

        </ResizablePanelGroup>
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
