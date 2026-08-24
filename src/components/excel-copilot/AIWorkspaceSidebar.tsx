'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Bot,
  AssignmentTurnedIn,
  Database,
  History,
  Add,
  ChevronRight,
  CheckCircle2,
  Circle,
  Loader2,
  AlertTriangle,
  FileText,
  Brain,
  Shield,
  Terminal,
  Sparkles,
  Info,
  X,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { motion, AnimatePresence } from 'framer-motion';
import type { AIWorkspaceTab } from '@/app/types';

const NAV_ITEMS: { id: AIWorkspaceTab; label: string; icon: React.ElementType }[] = [
  { id: 'planner', label: 'Planner', icon: AssignmentTurnedIn },
  { id: 'agents', label: 'Agents', icon: Bot },
  { id: 'memory', label: 'Memory', icon: Database },
  { id: 'logs', label: 'Logs', icon: History },
];

// ── Planner Panel ──
function PlannerPanel() {
  const { activePlan, createPlan, advancePlanStep, processedData, headers, stats } = useExcelCopilotStore();
  const [showCreator, setShowCreator] = useState(false);
  const [planTitle, setPlanTitle] = useState('');

  const hasData = processedData !== null && processedData.length > 0;

  const handleCreatePlan = () => {
    if (!planTitle.trim()) return;
    const steps = hasData
      ? [
          { label: 'Ingest & Profile Data', detail: `Loading ${stats?.totalRows || 0} rows, ${headers.length} columns` },
          { label: 'Data Quality Assessment', detail: 'Checking for missing values, duplicates, type mismatches' },
          { label: 'Apply Cleanup Operations', detail: 'Trim, standardize, fill missing values' },
          { label: 'Generate Analysis Report', detail: 'Summary statistics, anomalies, insights' },
        ]
      : [
          { label: 'Upload Dataset', detail: 'Import Excel or CSV file' },
          { label: 'Profile Data', detail: 'Auto-detect types, compute statistics' },
          { label: 'Clean & Transform', detail: 'Apply cleanup operations' },
          { label: 'Analyze & Export', detail: 'Generate insights and export results' },
        ];

    createPlan(planTitle.trim(), steps);
    setPlanTitle('');
    setShowCreator(false);
  };

  const handleAdvanceStep = () => {
    advancePlanStep('Step completed by user');
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto scrollbar-thin p-4 space-y-4">
      {/* New Plan Button */}
      <button
        onClick={() => setShowCreator(!showCreator)}
        className="w-full ai-gradient text-white text-xs font-semibold py-2.5 rounded-lg hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-sm"
      >
        <Add className="w-4 h-4" />
        New Analysis Plan
      </button>

      {/* Plan Creator */}
      <AnimatePresence>
        {showCreator && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="p-3 rounded-xl glass-panel-light border border-[oklch(0.75_0.18_195/0.2)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[oklch(0.75_0.18_195)]">Create Plan</span>
                <button onClick={() => setShowCreator(false)} className="text-[oklch(0.50_0.01_250)] hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleCreatePlan(); }}
                placeholder="e.g., Reconcile Q3 Expenses"
                className="w-full h-9 px-3 text-sm rounded-lg bg-[oklch(0.16_0.02_250)] border border-[oklch(0.25_0.03_250)] text-white placeholder-[oklch(0.45_0.01_250)] focus:outline-none focus:border-[oklch(0.55_0.10_195)]"
              />
              <button
                onClick={handleCreatePlan}
                disabled={!planTitle.trim()}
                className="w-full h-8 rounded-lg bg-[oklch(0.75_0.18_195/0.15)] text-[oklch(0.75_0.18_195)] text-xs font-medium hover:bg-[oklch(0.75_0.18_195/0.25)] disabled:opacity-30 transition-all"
              >
                Create Plan
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Plan */}
      {activePlan ? (
        <div className="relative rounded-xl glass-panel-light overflow-hidden">
          {/* Accent bar */}
          <div className="absolute top-0 left-0 w-1 h-full ai-gradient" />

          <div className="pl-3 pr-3 pt-3 pb-1">
            <h4 className="text-sm font-bold text-white mb-0.5">{activePlan.title}</h4>
            <p className="text-[10px] text-[oklch(0.50_0.01_250)]">
              Step {activePlan.currentStep + 1} of {activePlan.steps.length}
            </p>
          </div>

          {/* Steps */}
          <div className="px-3 pb-3 pl-5">
            <ul className="space-y-2.5 relative ml-1 border-l border-[oklch(0.25_0.03_250)]">
              {activePlan.steps.map((step, i) => (
                <li key={step.id} className="relative pl-5">
                  {/* Dot */}
                  <div className={`absolute -left-[21px] top-0.5 w-3 h-3 rounded-full border-2 ${
                    step.status === 'completed'
                      ? 'bg-[oklch(0.65_0.15_160)] border-[oklch(0.65_0.15_160/0.3)]'
                      : step.status === 'active'
                      ? 'bg-[oklch(0.75_0.18_195)] border-[oklch(0.75_0.18_195/0.3)] shadow-[0_0_8px_oklch(0.75_0.18_195/0.5)]'
                      : 'bg-[oklch(0.14_0.02_250)] border-[oklch(0.25_0.03_250)]'
                  }`} />

                  <div className={`${step.status === 'completed' ? 'text-[oklch(0.45_0.01_250)] line-through' : step.status === 'active' ? 'text-white font-medium' : 'text-[oklch(0.55_0.01_250)]'}`}>
                    <span className="text-xs">{i + 1}. {step.label}</span>
                    {step.status === 'active' && step.detail && (
                      <div className="mt-1 text-[10px] font-mono text-[oklch(0.55_0.10_195)] bg-[oklch(0.14_0.02_250)] p-2 rounded border border-[oklch(0.25_0.03_250)] break-all">
                        {step.detail}
                      </div>
                    )}
                    {step.status === 'completed' && step.detail && (
                      <span className="text-[10px] text-[oklch(0.45_0.01_250)] ml-2">— {step.detail}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {/* Advance button */}
            {activePlan.steps.some(s => s.status === 'active') && (
              <button
                onClick={handleAdvanceStep}
                className="mt-3 w-full h-8 rounded-lg bg-[oklch(0.75_0.18_195/0.1)] border border-[oklch(0.75_0.18_195/0.2)] text-[oklch(0.75_0.18_195)] text-xs font-medium hover:bg-[oklch(0.75_0.18_195/0.2)] transition-all flex items-center justify-center gap-1.5"
              >
                <Play className="w-3 h-3" />
                Complete Current Step
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <AssignmentTurnedIn className="w-10 h-10 text-[oklch(0.25_0.03_250)] mb-3" />
          <p className="text-sm text-[oklch(0.45_0.01_250)]">No active plan</p>
          <p className="text-[11px] text-[oklch(0.35_0.01_250)] mt-1">Create one to track your analysis workflow</p>
        </div>
      )}
    </div>
  );
}

// ── Agents Panel ──
function AgentsPanel() {
  const { processedData, headers, stats, addMessage, setChatOpen, setAIWorkspaceTab } = useExcelCopilotStore();
  const hasData = processedData !== null && processedData.length > 0;

  const agents = [
    {
      id: 'formula',
      name: 'Formula Generator',
      desc: 'Generates VLOOKUP, IF, SUMIF, and custom formulas for your data',
      icon: Sparkles,
      color: 'oklch(0.75 0.18 195)',
      prompt: 'Generate a formula for my data',
      needsData: true,
    },
    {
      id: 'cleaner',
      name: 'Data Cleaner',
      desc: 'Trims whitespace, fixes casing, standardizes formats, fills blanks',
      icon: Shield,
      color: 'oklch(0.65 0.15 160)',
      prompt: 'Clean the data and give me a plan',
      needsData: true,
    },
    {
      id: 'anomaly',
      name: 'Anomaly Detector',
      desc: 'Finds outliers, duplicates, missing values, and type mismatches',
      icon: AlertTriangle,
      color: 'oklch(0.65 0.22 25)',
      prompt: 'Detect anomalies in my data',
      needsData: true,
    },
    {
      id: 'analyst',
      name: 'Data Analyst',
      desc: 'Provides summaries, comparisons, trends, and scenario analysis',
      icon: Brain,
      color: 'oklch(0.70 0.15 200)',
      prompt: 'Summarize my data',
      needsData: true,
    },
    {
      id: 'tutor',
      name: 'Excel Tutor',
      desc: 'Answers any Excel question with tutorials and examples',
      icon: FileText,
      color: 'oklch(0.75 0.15 300)',
      prompt: 'What can you do?',
      needsData: false,
    },
  ];

  const handleAgentAction = (agent: typeof agents[0]) => {
    addMessage('user', agent.prompt);
    setChatOpen(true);
    // Switch to agents is implicit - user sees chat
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto scrollbar-thin p-4 space-y-3">
      <div className="text-center mb-2">
        <div className="w-12 h-12 rounded-full bg-[oklch(0.75_0.18_195/0.1)] flex items-center justify-center mx-auto mb-2 cyan-glow">
          <Bot className="w-6 h-6 text-[oklch(0.75_0.18_195)]" />
        </div>
        <h3 className="text-sm font-bold text-white">AI Agents</h3>
        <p className="text-[11px] text-[oklch(0.50_0.01_250)] mt-0.5">Select an agent to start</p>
      </div>

      {agents
        .filter(a => hasData || !a.needsData)
        .map((agent) => (
          <motion.button
            key={agent.id}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => handleAgentAction(agent)}
            className="w-full text-left p-3 rounded-xl border border-[oklch(0.25_0.03_250)] bg-[oklch(0.12_0.015_250/0.5)] hover:border-[oklch(0.75_0.18_195/0.2)] transition-all group"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors" style={{ backgroundColor: `${agent.color}15` }}>
                <agent.icon className="w-4 h-4" style={{ color: agent.color }} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white group-hover:text-[oklch(0.75_0.18_195)] transition-colors">
                  {agent.name}
                </p>
                <p className="text-[10px] text-[oklch(0.50_0.01_250)] mt-0.5 leading-relaxed">
                  {agent.desc}
                </p>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-[oklch(0.35_0.02_250)] group-hover:text-[oklch(0.55_0.10_195)] shrink-0 mt-1 transition-colors" />
            </div>
          </motion.button>
        ))}
    </div>
  );
}

// ── Memory Panel ──
function MemoryPanel() {
  const { memoryEntries, addMemoryEntry, processedData, stats, headers } = useExcelCopilotStore();
  const hasData = processedData !== null;

  useEffect(() => {
    if (hasData && memoryEntries.length === 0) {
      // Auto-populate memory entries based on data
      const numCols = stats?.columns.filter(c => c.type === 'number') || [];
      const textCols = stats?.columns.filter(c => c.type === 'string') || [];
      const dateCols = stats?.columns.filter(c => c.type === 'date') || [];

      if (numCols.length > 0) {
        addMemoryEntry({
          source: 'Data Profile',
          relevance: 0.95,
          excerpt: `Numeric columns detected: ${numCols.map(c => c.name).join(', ')}. Range analysis available for aggregation formulas.`,
          type: 'context',
        });
      }
      if (textCols.length > 0) {
        addMemoryEntry({
          source: 'Data Profile',
          relevance: 0.92,
          excerpt: `Text columns detected: ${textCols.slice(0, 5).map(c => c.name).join(', ')}. Text manipulation and categorization available.`,
          type: 'context',
        });
      }
      if (dateCols.length > 0) {
        addMemoryEntry({
          source: 'Data Profile',
          relevance: 0.88,
          excerpt: `Date columns detected: ${dateCols.map(c => c.name).join(', ')}. Date standardization and time-series analysis available.`,
          type: 'context',
        });
      }
      if (stats && stats.missingCells > 0) {
        addMemoryEntry({
          source: 'Quality Alert',
          relevance: 0.85,
          excerpt: `Dataset has ${stats.missingCells} missing cells (${((stats.missingCells / stats.totalCells) * 100).toFixed(1)}%). Consider fill-forward or statistical imputation.`,
          type: 'rule',
        });
      }
      if (stats && stats.duplicateRows > 0) {
        addMemoryEntry({
          source: 'Quality Alert',
          relevance: 0.87,
          excerpt: `${stats.duplicateRows} duplicate rows detected. Run deduplication before analysis to avoid skewed results.`,
          type: 'rule',
        });
      }
      addMemoryEntry({
        source: 'Schema',
        relevance: 0.80,
        excerpt: `Dataset schema: ${headers.join(' | ')}. Total ${stats?.totalRows || 0} rows × ${headers.length} columns.`,
        type: 'document',
      });
    }
  }, [hasData]);

  return (
    <div className="flex flex-col h-full overflow-y-auto scrollbar-thin p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold text-white">Enterprise Memory</h3>
          <div className="w-1.5 h-1.5 rounded-full bg-[oklch(0.65_0.15_160)] pulse-cyan" />
        </div>
        <span className="text-[10px] text-[oklch(0.45_0.01_250)]">
          {memoryEntries.length} entries
        </span>
      </div>

      {memoryEntries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Database className="w-10 h-10 text-[oklch(0.25_0.03_250)] mb-3" />
          <p className="text-sm text-[oklch(0.45_0.01_250)]">No memory entries</p>
          <p className="text-[11px] text-[oklch(0.35_0.01_250)] mt-1">Upload data to auto-generate context</p>
        </div>
      ) : (
        <div className="space-y-2">
          {memoryEntries.map((entry) => (
            <motion.div
              key={entry.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3 rounded-lg border border-[oklch(0.25_0.03_250/0.5)] bg-[oklch(0.10_0.015_250)] text-xs"
            >
              <div className="flex items-center gap-2 mb-1.5">
                <span className="px-1.5 py-0.5 rounded text-[9px] font-medium uppercase tracking-wider" style={{
                  color: entry.type === 'rule' ? 'oklch(0.80 0.12 80)' : entry.type === 'context' ? 'oklch(0.75 0.18 195)' : 'oklch(0.70 0.02_250)',
                  backgroundColor: `${entry.type === 'rule' ? 'oklch(0.80 0.12 80)' : entry.type === 'context' ? 'oklch(0.75 0.18 195)' : 'oklch(0.70 0.02_250)'}12`,
                }}>
                  {entry.type}
                </span>
                <span className="text-[oklch(0.45_0.01_250)]">{entry.source}</span>
                <span className="ml-auto text-[10px] font-mono text-[oklch(0.75_0.18_195)]">{(entry.relevance * 100).toFixed(0)}%</span>
              </div>
              <p className="text-[oklch(0.65_0.02_250)] leading-relaxed">{entry.excerpt}</p>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Logs Panel ──
function LogsPanel() {
  const { chainLogs, clearChainLogs, cleanupHistory, processedData, rawData, setProcessedData, addMessage, addCleanupAction } = useExcelCopilotStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chainLogs]);

  const handleUndo = () => {
    if (rawData) {
      setProcessedData(rawData);
      addCleanupAction({
        type: 'undo_all',
        label: 'Undo All AI Actions',
        description: 'Reverted to original data',
        affectedRows: rawData.length,
      });
      addMessage('system', '**All AI actions undone.** Data reverted to original state.');
    }
  };

  const statusColors: Record<string, string> = {
    info: 'oklch(0.75 0.18 195)',
    success: 'oklch(0.65 0.15 160)',
    warning: 'oklch(0.80 0.12 80)',
    error: 'oklch(0.65 0.22 25)',
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-[oklch(0.25_0.03_250)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-[oklch(0.75_0.18_195)]" />
          <span className="text-xs font-semibold text-white">Execution Logs</span>
          {chainLogs.length > 0 && (
            <span className="flex items-center gap-1 text-[10px] text-[oklch(0.55_0.10_195)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[oklch(0.65_0.15_160)] animate-pulse" />
              Streaming
            </span>
          )}
        </div>
        {chainLogs.length > 0 && (
          <button
            onClick={clearChainLogs}
            className="text-[10px] text-[oklch(0.45_0.01_250)] hover:text-white transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {/* Logs List */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto log-container p-4">
        {chainLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <History className="w-10 h-10 text-[oklch(0.25_0.03_250)] mb-3" />
            <p className="text-sm text-[oklch(0.45_0.01_250)]">No logs yet</p>
            <p className="text-[11px] text-[oklch(0.35_0.01_250)] mt-1">Logs appear as you interact with the copilot</p>
          </div>
        ) : (
          <div className="space-y-3">
            {chainLogs.map((log, i) => (
              <div key={log.id} className="flex items-start gap-3">
                {/* Timeline dot */}
                <div className="flex flex-col items-center mt-1.5">
                  <div
                    className="w-3 h-3 rounded-full border-2 shrink-0"
                    style={{
                      borderColor: statusColors[log.status] || statusColors.info,
                      backgroundColor: log.status === 'success' ? statusColors.success : 'oklch(0.10 0.015 250)',
                    }}
                  />
                  {i < chainLogs.length - 1 && (
                    <div className="w-px h-full min-h-[16px] bg-[oklch(0.25_0.03_250/0.4)] mt-1" />
                  )}
                </div>
                <div className="min-w-0 flex-1 pb-1">
                  <span className="text-[11px] font-semibold block mb-0.5" style={{ color: statusColors[log.status] || statusColors.info }}>
                    {log.step}
                  </span>
                  <span className="text-[11px] text-[oklch(0.55_0.01_250)] block leading-relaxed">
                    {log.content}
                  </span>
                  {log.detail && (
                    <span className="text-[10px] text-[oklch(0.45_0.01_250)] block mt-0.5 italic">
                      {log.detail}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Data Governance Section */}
      {cleanupHistory.length > 0 && (
        <div className="border-t border-[oklch(0.25_0.03_250)] p-4 shrink-0">
          <div className="flex items-center gap-2 mb-2">
            <Shield className="w-3 h-3 text-[oklch(0.65_0.22_25)]" />
            <span className="text-[10px] font-medium text-[oklch(0.55_0.01_250)] uppercase tracking-wider">Data Governance</span>
          </div>
          <div className="space-y-1 max-h-24 overflow-y-auto scrollbar-thin">
            {cleanupHistory.slice(0, 5).map((action) => (
              <div key={action.id} className="flex justify-between items-center text-[10px] px-2 py-1 rounded bg-[oklch(0.10_0.015_250)]">
                <span className="text-[oklch(0.65_0.02_250)]">{action.label}</span>
                <span className="text-[oklch(0.45_0.01_250)]">{action.affectedRows} rows</span>
              </div>
            ))}
          </div>
          <button
            onClick={handleUndo}
            className="mt-2 w-full h-8 rounded-lg bg-[oklch(0.65_0.22_25/0.1)] border border-[oklch(0.65_0.22_25/0.2)] text-[oklch(0.65_0.22_25)] text-[11px] font-medium hover:bg-[oklch(0.65_0.22_25/0.2)] transition-all flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3 h-3" />
            Undo AI Actions
          </button>
        </div>
      )}
    </div>
  );
}

// ── Main Sidebar ──
export function AIWorkspaceSidebar() {
  const { aiWorkspaceTab, setAIWorkspaceTab } = useExcelCopilotStore();

  return (
    <div className="flex flex-col h-full">
      {/* Sidebar Header */}
      <div className="p-4 border-b border-[oklch(0.25_0.03_250)]">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-[oklch(0.75_0.18_195/0.15)] flex items-center justify-center cyan-glow">
            <Bot className="w-5 h-5 text-[oklch(0.75_0.18_195)]" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[oklch(0.75_0.18_195)] leading-none">AI Workspace</h2>
            <p className="text-[10px] text-[oklch(0.50_0.01_250)] leading-none mt-0.5">Agentic Workflow Active</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="px-3 py-2 space-y-0.5 shrink-0">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            onClick={() => setAIWorkspaceTab(item.id)}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              aiWorkspaceTab === item.id
                ? 'bg-[oklch(0.75_0.18_195/0.12)] text-[oklch(0.75_0.18_195)]'
                : 'text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.80_0.01_250)] hover:bg-[oklch(0.22_0.04_250)]'
            }`}
          >
            <item.icon className="w-4 h-4" />
            <span>{item.label}</span>
            {aiWorkspaceTab === item.id && (
              <div className="ml-auto w-1.5 h-1.5 rounded-full bg-[oklch(0.75_0.18_195)]" />
            )}
          </button>
        ))}
      </nav>

      {/* Content */}
      <div className="flex-1 min-h-0 border-t border-[oklch(0.25_0.03_250/0.5)]">
        <AnimatePresence mode="wait">
          {aiWorkspaceTab === 'planner' && (
            <motion.div key="planner" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.15 }} className="h-full">
              <PlannerPanel />
            </motion.div>
          )}
          {aiWorkspaceTab === 'agents' && (
            <motion.div key="agents" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.15 }} className="h-full">
              <AgentsPanel />
            </motion.div>
          )}
          {aiWorkspaceTab === 'memory' && (
            <motion.div key="memory" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.15 }} className="h-full">
              <MemoryPanel />
            </motion.div>
          )}
          {aiWorkspaceTab === 'logs' && (
            <motion.div key="logs" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.15 }} className="h-full">
              <LogsPanel />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}