import { create } from 'zustand';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  codeBlocks?: { language: string; code: string }[];
}

export interface DataColumn {
  name: string;
  type: 'string' | 'number' | 'date' | 'boolean' | 'mixed' | 'empty';
  nonNull: number;
  nullCount: number;
  unique: number;
  sampleValues: string[];
}

export interface DataStats {
  totalRows: number;
  totalCols: number;
  totalCells: number;
  missingCells: number;
  duplicateRows: number;
  columns: DataColumn[];
}

export interface CleanupAction {
  id: string;
  type: string;
  label: string;
  description: string;
  timestamp: Date;
  affectedRows: number;
}

export interface PlanStep {
  id: string;
  label: string;
  status: 'pending' | 'active' | 'completed' | 'failed';
  detail?: string;
}

export interface AnalysisPlan {
  id: string;
  title: string;
  steps: PlanStep[];
  currentStep: number;
  createdAt: Date;
}

export interface ChainLog {
  id: string;
  step: string;
  content: string;
  detail?: string;
  status: 'info' | 'success' | 'warning' | 'error';
  timestamp: Date;
}

export interface MemoryEntry {
  id: string;
  source: string;
  relevance: number;
  excerpt: string;
  type: 'document' | 'context' | 'rule';
}

interface ExcelCopilotState {
  // File state
  fileName: string | null;
  fileSize: number | null;
  fileType: string | null;
  rawData: Record<string, unknown>[] | null;
  processedData: Record<string, unknown>[] | null;
  headers: string[];
  stats: DataStats | null;
  fileBuffer: number[] | null;
  headerRowIndex: number;
  totalRawRows: number;

  // Chat state
  messages: ChatMessage[];
  isTyping: boolean;
  chatOpen: boolean;

  // Cleanup state
  cleanupHistory: CleanupAction[];

  // UI state
  activeTab: 'chat' | 'tools' | 'stats';
  selectedCells: string[];
  isProcessing: boolean;
  formulaBarValue: string;
  selectedCellRef: string;

  // AI Workspace state
  aiWorkspaceTab: 'planner' | 'agents' | 'memory' | 'logs';
  activePlan: AnalysisPlan | null;
  planHistory: AnalysisPlan[];
  chainLogs: ChainLog[];
  memoryEntries: MemoryEntry[];

  // Actions
  setFile: (name: string, size: number, type: string) => void;
  setRawData: (data: Record<string, unknown>[], headers: string[]) => void;
  setProcessedData: (data: Record<string, unknown>[]) => void;
  setStats: (stats: DataStats) => void;
  setFileBuffer: (buffer: number[]) => void;
  setHeaderRowIndex: (index: number) => void;
  setTotalRawRows: (rows: number) => void;
  addMessage: (role: 'user' | 'assistant' | 'system', content: string, codeBlocks?: { language: string; code: string }[]) => void;
  clearMessages: () => void;
  setTyping: (typing: boolean) => void;
  setChatOpen: (open: boolean) => void;
  addCleanupAction: (action: Omit<CleanupAction, 'id' | 'timestamp'>) => void;
  setActiveTab: (tab: 'chat' | 'tools' | 'stats') => void;
  setSelectedCells: (cells: string[]) => void;
  setProcessing: (processing: boolean) => void;
  resetData: () => void;

  // AI Workspace actions
  setAIWorkspaceTab: (tab: 'planner' | 'agents' | 'memory' | 'logs') => void;
  setFormulaBarValue: (value: string) => void;
  setSelectedCellRef: (ref: string) => void;
  createPlan: (title: string, steps: { label: string; detail?: string }[]) => void;
  advancePlanStep: (detail?: string) => void;
  completeCurrentPlanStep: () => void;
  addChainLog: (step: string, content: string, status?: ChainLog['status'], detail?: string) => void;
  clearChainLogs: () => void;
  addMemoryEntry: (entry: Omit<MemoryEntry, 'id'>) => void;
  clearMemory: () => void;
}

export const useExcelCopilotStore = create<ExcelCopilotState>((set, get) => ({
  fileName: null,
  fileSize: null,
  fileType: null,
  rawData: null,
  processedData: null,
  headers: [],
  stats: null,
  fileBuffer: null,
  headerRowIndex: 0,
  totalRawRows: 0,
  messages: [],
  isTyping: false,
  chatOpen: true,
  cleanupHistory: [],
  activeTab: 'chat',
  selectedCells: [],
  isProcessing: false,
  formulaBarValue: '',
  selectedCellRef: 'A1',

  // AI Workspace defaults
  aiWorkspaceTab: 'planner',
  activePlan: null,
  planHistory: [],
  chainLogs: [],
  memoryEntries: [],

  setFile: (name, size, type) => set({ fileName: name, fileSize: size, fileType: type }),
  setRawData: (data, headers) => set({ rawData: data, headers }),
  setProcessedData: (data) => set({ processedData: data }),
  setStats: (stats) => set({ stats }),
  setFileBuffer: (buffer) => set({ fileBuffer: buffer }),
  setHeaderRowIndex: (index) => set({ headerRowIndex: index }),
  setTotalRawRows: (rows) => set({ totalRawRows: rows }),
  addMessage: (role, content, codeBlocks) =>
    set((state) => ({
      messages: [
        ...state.messages,
        {
          id: crypto.randomUUID(),
          role,
          content,
          timestamp: new Date(),
          codeBlocks,
        },
      ],
    })),
  clearMessages: () => set({ messages: [] }),
  setTyping: (typing) => set({ isTyping: typing }),
  setChatOpen: (open) => set({ chatOpen: open }),
  addCleanupAction: (action) =>
    set((state) => ({
      cleanupHistory: [
        {
          ...action,
          id: crypto.randomUUID(),
          timestamp: new Date(),
        },
        ...state.cleanupHistory,
      ],
    })),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setSelectedCells: (cells) => set({ selectedCells: cells }),
  setProcessing: (processing) => set({ isProcessing: processing }),
  resetData: () =>
    set({
      fileName: null,
      fileSize: null,
      fileType: null,
      rawData: null,
      processedData: null,
      headers: [],
      stats: null,
      fileBuffer: null,
      headerRowIndex: 0,
      totalRawRows: 0,
      cleanupHistory: [],
      selectedCells: [],
      messages: [],
      activePlan: null,
      planHistory: [],
      chainLogs: [],
      memoryEntries: [],
    }),

  // AI Workspace actions
  setAIWorkspaceTab: (tab) => set({ aiWorkspaceTab: tab }),
  setFormulaBarValue: (value) => set({ formulaBarValue: value }),
  setSelectedCellRef: (ref) => set({ selectedCellRef: ref }),

  createPlan: (title, steps) => {
    const plan: AnalysisPlan = {
      id: crypto.randomUUID(),
      title,
      steps: steps.map((s, i) => ({
        id: crypto.randomUUID(),
        label: s.label,
        status: i === 0 ? 'active' : 'pending',
        detail: s.detail,
      })),
      currentStep: 0,
      createdAt: new Date(),
    };
    set({
      activePlan: plan,
      planHistory: [plan, ...get().planHistory].slice(0, 10),
      chainLogs: [],
    });
  },

  advancePlanStep: (detail) => {
    const { activePlan } = get();
    if (!activePlan) return;
    const steps = [...activePlan.steps];
    if (steps[activePlan.currentStep]) {
      steps[activePlan.currentStep] = {
        ...steps[activePlan.currentStep],
        status: 'completed',
        detail: detail || steps[activePlan.currentStep].detail,
      };
    }
    const nextStep = activePlan.currentStep + 1;
    if (nextStep < steps.length) {
      steps[nextStep] = { ...steps[nextStep], status: 'active' };
    }
    set({
      activePlan: { ...activePlan, steps, currentStep: Math.min(nextStep, steps.length - 1) },
    });
  },

  completeCurrentPlanStep: () => {
    get().advancePlanStep();
  },

  addChainLog: (step, content, status = 'info', detail) =>
    set((state) => ({
      chainLogs: [
        ...state.chainLogs,
        {
          id: crypto.randomUUID(),
          step,
          content,
          detail,
          status,
          timestamp: new Date(),
        },
      ],
    })),

  clearChainLogs: () => set({ chainLogs: [] }),

  addMemoryEntry: (entry) =>
    set((state) => ({
      memoryEntries: [
        ...state.memoryEntries,
        { ...entry, id: crypto.randomUUID() },
      ],
    })),

  clearMemory: () => set({ memoryEntries: [] }),
}));
