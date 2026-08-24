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

  // Cleanup state
  cleanupHistory: CleanupAction[];

  // UI state
  activeTab: 'chat' | 'tools' | 'stats';
  selectedCells: string[];
  isProcessing: boolean;

  // Actions
  setFile: (name: string, size: number, type: string) => void;
  setRawData: (data: Record<string, unknown>[], headers: string[]) => void;
  setProcessedData: (data: Record<string, unknown>[]) => void;
  setStats: (stats: DataStats) => void;
  setFileBuffer: (buffer: number[]) => void;
  setHeaderRowIndex: (index: number) => void;
  setTotalRawRows: (rows: number) => void;
  addMessage: (role: 'user' | 'assistant' | 'system', content: string, codeBlocks?: { language: string; code: string }[]) => void;
  setTyping: (typing: boolean) => void;
  addCleanupAction: (action: Omit<CleanupAction, 'id' | 'timestamp'>) => void;
  setActiveTab: (tab: 'chat' | 'tools' | 'stats') => void;
  setSelectedCells: (cells: string[]) => void;
  setProcessing: (processing: boolean) => void;
  resetData: () => void;
}

export const useExcelCopilotStore = create<ExcelCopilotState>((set) => ({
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
  messages: [
    {
      id: 'welcome',
      role: 'system',
      content: 'Welcome to **Excel Copilot**. Upload a spreadsheet to get started. I can help you clean data, generate formulas, detect anomalies, and prepare your dataset for analysis.',
      timestamp: new Date(),
    },
  ],
  isTyping: false,
  cleanupHistory: [],
  activeTab: 'chat',
  selectedCells: [],
  isProcessing: false,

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
  setTyping: (typing) => set({ isTyping: typing }),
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
      messages: [
        {
          id: 'welcome',
          role: 'system',
          content: 'Welcome to **Excel Copilot**. Upload a spreadsheet to get started.',
          timestamp: new Date(),
        },
      ],
    }),
}));
