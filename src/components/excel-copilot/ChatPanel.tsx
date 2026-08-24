'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send,
  Bot,
  User,
  Sparkles,
  Copy,
  Check,
  Trash2,
  FunctionSquare,
  Paintbrush,
  BarChart3,
  Zap,
  X,
  Minimize2,
  Maximize2,
  Lightbulb,
  Wand2,
  Shield,
  RotateCcw,
  ArrowRight,
  Database,
  Eye,
  Trash,
  Calendar,
  Columns3,
  Table2,
  TrendingUp,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group my-3 rounded-xl overflow-hidden border border-[oklch(0.25_0.03_250)]">
      <div className="flex items-center justify-between px-4 py-2 bg-[oklch(0.12_0.015_250)] border-b border-[oklch(0.25_0.03_250)]">
        <span className="text-[10px] font-mono font-medium text-[oklch(0.75_0.18_195)] uppercase tracking-wider">{language}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-[10px] text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.75_0.18_195)] transition-colors"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto scrollbar-thin text-xs leading-relaxed">
        <code className="text-[oklch(0.85_0.01_250)] font-mono">{code}</code>
      </pre>
    </div>
  );
}

function MessageBubble({ message }: { message: { role: string; content: string; timestamp: Date } }) {
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
    >
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
          isUser
            ? 'bg-[oklch(0.75_0.18_195/0.15)]'
            : isSystem
            ? 'bg-[oklch(0.65_0.22_25/0.15)]'
            : 'bg-[oklch(0.75_0.18_195/0.2)]'
        }`}
      >
        {isUser ? (
          <User className="w-3.5 h-3.5 text-[oklch(0.75_0.18_195)]" />
        ) : isSystem ? (
          <Shield className="w-3.5 h-3.5 text-[oklch(0.65_0.22_25)]" />
        ) : (
          <Bot className="w-3.5 h-3.5 text-[oklch(0.75_0.18_195)]" />
        )}
      </div>

      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-[oklch(0.75_0.18_195/0.12)] text-[oklch(0.95_0.01_250)] border border-[oklch(0.75_0.18_195/0.15)]'
            : isSystem
            ? 'bg-[oklch(0.65_0.22_25/0.08)] text-[oklch(0.85_0.01_250)] border border-[oklch(0.65_0.22_25/0.12)]'
            : 'glass-panel-light text-[oklch(0.90_0.01_250)]'
        }`}
      >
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
              return <CodeBlock code={String(children).replace(/^\n|\n$/g, '')} language={lang} />;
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
    </motion.div>
  );
}

// User-friendly quick action tiles for the welcome screen
const QUICK_TILES = [
  {
    id: 'summarize',
    label: 'Summarize Data',
    desc: 'Get a full overview of your dataset',
    icon: Database,
    color: 'oklch(0.75 0.18 195)',
    prompt: 'Summarize my data',
    needsData: true,
  },
  {
    id: 'formulas',
    label: 'Write Formulas',
    desc: 'VLOOKUP, IF, SUMIF & more',
    icon: FunctionSquare,
    color: 'oklch(0.65 0.15 180)',
    prompt: 'Generate a VLOOKUP',
    needsData: true,
  },
  {
    id: 'cleanup',
    label: 'Clean Up Data',
    desc: 'Fix formats, trim, deduplicate',
    icon: Paintbrush,
    color: 'oklch(0.80 0.12 80)',
    prompt: 'Clean the data',
    needsData: true,
  },
  {
    id: 'anomalies',
    label: 'Find Issues',
    desc: 'Detect outliers & anomalies',
    icon: Eye,
    color: 'oklch(0.70 0.15 200)',
    prompt: 'Detect anomalies',
    needsData: true,
  },
  {
    id: 'duplicates',
    label: 'Remove Duplicates',
    desc: 'Find & handle duplicate rows',
    icon: Trash,
    color: 'oklch(0.65 0.22 25)',
    prompt: 'Find duplicates',
    needsData: true,
  },
  {
    id: 'dates',
    label: 'Fix Dates',
    desc: 'Standardize date formats',
    icon: Calendar,
    color: 'oklch(0.75 0.15 300)',
    prompt: 'Fix date formats',
    needsData: true,
  },
  {
    id: 'transform',
    label: 'Transform Text',
    desc: 'Split, extract & combine',
    icon: Columns3,
    color: 'oklch(0.70 0.12 160)',
    prompt: 'Extract text from column',
    needsData: true,
  },
  {
    id: 'scenario',
    label: 'What-If Analysis',
    desc: 'Projections & forecasting',
    icon: TrendingUp,
    color: 'oklch(0.60 0.18 250)',
    prompt: 'Scenario analysis',
    needsData: true,
  },
];

export function ChatPanel() {
  const [input, setInput] = useState('');
  const [isMinimized, setIsMinimized] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const {
    messages,
    addMessage,
    setTyping,
    isTyping,
    stats,
    headers,
    processedData,
    clearMessages,
    chatOpen,
    setChatOpen,
    cleanupHistory,
    rawData,
    setProcessedData,
    addCleanupAction,
    addChainLog,
  } = useExcelCopilotStore();

  const hasData = processedData !== null && processedData.length > 0;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim()) return;
    setInput('');

    addMessage('user', text);
    setTyping(true);

    addChainLog('Intent Parsing', `> Parsed: "${text.trim().slice(0, 60)}${text.length > 60 ? '...' : ''}"`);

    try {
      const res = await fetch('/api/copilot-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, stats, headers }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      if (data.error) {
        addMessage('system', `Error: ${data.error}`);
        addChainLog('Error', `> ${data.error}`, 'error');
      } else {
        addMessage('assistant', data.response);
        addChainLog('Response Generated', `> Delivered ${data.response.length} characters`, 'success');
      }
    } catch (err) {
      const errorMsg = 'Failed to get a response. Please check your connection and try again.';
      addMessage('system', errorMsg);
      addChainLog('Network Error', `> ${errorMsg}`, 'error');
    } finally {
      setTyping(false);
    }
  }, [addMessage, setTyping, stats, headers, addChainLog]);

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
        type: 'undo_all',
        label: 'Undo All AI Actions',
        description: 'Reverted to original data',
        affectedRows: rawData.length,
      });
      addMessage('system', '**All AI actions undone.** Data reverted to original state.');
      addChainLog('Undo', '> Reverted to original data', 'warning');
    }
  };

  if (!chatOpen) return null;

  return (
    <div className="flex flex-col h-full">
      {/* ===== Chat Header ===== */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[oklch(0.25_0.03_250)] shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[oklch(0.75_0.18_195/0.15)] flex items-center justify-center cyan-glow">
            <Bot className="w-4 h-4 text-[oklch(0.75_0.18_195)]" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-white leading-none">AI Copilot</h2>
            <p className="text-[10px] text-[oklch(0.50_0.01_250)] leading-none mt-0.5">
              {isTyping ? 'Thinking...' : hasData ? `${processedData!.length} rows loaded` : 'Ready to help'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {cleanupHistory.length > 0 && (
            <button
              onClick={handleUndo}
              className="h-7 px-2 text-[10px] font-medium rounded-lg text-[oklch(0.65_0.22_25)] hover:text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.65_0.22_25/0.1)] border border-[oklch(0.65_0.22_25/0.2)] transition-all flex items-center gap-1"
              title="Undo all AI actions"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden xl:inline">Undo</span>
            </button>
          )}
          <button
            onClick={handleClearChat}
            className="h-7 w-7 flex items-center justify-center rounded-lg text-[oklch(0.50_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)] transition-all"
            title="Clear chat"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className="h-7 w-7 flex items-center justify-center rounded-lg text-[oklch(0.50_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)] transition-all"
          >
            {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => setChatOpen(false)}
            className="h-7 w-7 flex items-center justify-center rounded-lg text-[oklch(0.50_0.01_250)] hover:text-[oklch(0.65_0.22_25)] hover:bg-[oklch(0.65_0.22_25/0.1)] transition-all"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ===== Chat Body (animated) ===== */}
      <AnimatePresence>
        {!isMinimized && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {/* --- Messages / Welcome Area --- */}
            <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-3 space-y-3">

              {/* ===== WELCOME STATE (no messages yet) ===== */}
              {messages.length === 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="flex flex-col gap-4"
                >
                  {/* Welcome heading */}
                  <div className="text-center py-2">
                    <div className="w-11 h-11 rounded-2xl bg-[oklch(0.75_0.18_195/0.1)] flex items-center justify-center mx-auto mb-2.5 cyan-glow">
                      <Sparkles className="w-5 h-5 text-[oklch(0.75_0.18_195)]" />
                    </div>
                    <h2 className="text-sm font-bold text-white mb-1">Excel Copilot</h2>
                    <p className="text-[11px] text-[oklch(0.55_0.01_250)]">
                      {hasData
                        ? `${processedData!.length} rows, ${headers.length} columns loaded`
                        : 'Ask about formulas, cleanup, or upload data'}
                    </p>
                  </div>

                  {/* Quick Action Tiles — grid of clickable cards */}
                  {hasData ? (
                    <div className="grid grid-cols-2 gap-2">
                      {QUICK_TILES.map((tile) => {
                        const Icon = tile.icon;
                        return (
                          <motion.button
                            key={tile.id}
                            onClick={() => sendMessage(tile.prompt)}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className="flex flex-col items-center gap-1.5 p-3 rounded-xl text-left transition-all group cursor-pointer"
                            style={{
                              background: `oklch(0.14 0.02 250 / 0.6)`,
                              border: `1px solid oklch(0.25 0.03 250 / 0.4)`,
                            }}
                            onMouseEnter={(e) => {
                              (e.currentTarget as HTMLElement).style.background = 'oklch(0.18 0.03 250 / 0.8)';
                              (e.currentTarget as HTMLElement).style.borderColor = tile.color.replace(')', ' / 0.4)');
                            }}
                            onMouseLeave={(e) => {
                              (e.currentTarget as HTMLElement).style.background = 'oklch(0.14 0.02 250 / 0.6)';
                              (e.currentTarget as HTMLElement).style.borderColor = 'oklch(0.25 0.03 250 / 0.4)';
                            }}
                          >
                            <div
                              className="w-8 h-8 rounded-lg flex items-center justify-center"
                              style={{ background: tile.color.replace(')', ' / 0.12)') }}
                            >
                              <Icon className="w-4 h-4" style={{ color: tile.color }} />
                            </div>
                            <span className="text-[11px] font-medium text-[oklch(0.85_0.01_250)] group-hover:text-white transition-colors leading-tight text-center">
                              {tile.label}
                            </span>
                            <span className="text-[9px] text-[oklch(0.45_0.01_250)] leading-tight text-center">
                              {tile.desc}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  ) : (
                    /* No data — show learning options */
                    <div className="space-y-2">
                      <p className="text-[10px] font-medium text-[oklch(0.50_0.01_250)] uppercase tracking-wider px-1">Quick Start</p>
                      {[
                        { icon: Lightbulb, label: 'What can you do?', prompt: 'What can you do?', color: 'oklch(0.75 0.15 300)' },
                        { icon: FunctionSquare, label: 'How does XLOOKUP work?', prompt: 'How does XLOOKUP work?', color: 'oklch(0.65 0.15 180)' },
                        { icon: Paintbrush, label: 'How to remove duplicates?', prompt: 'How to remove duplicates?', color: 'oklch(0.80 0.12 80)' },
                        { icon: Table2, label: 'Pivot table tutorial', prompt: 'Pivot table tutorial', color: 'oklch(0.70 0.15 200)' },
                      ].map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.label}
                            onClick={() => sendMessage(item.prompt)}
                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[oklch(0.75_0.18_195/0.05)] transition-all text-left group border border-transparent hover:border-[oklch(0.25_0.03_250/0.5)]"
                          >
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: item.color.replace(')', ' / 0.1)') }}>
                              <Icon className="w-4 h-4" style={{ color: item.color }} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <span className="text-[11px] font-medium text-[oklch(0.80_0.01_250)] group-hover:text-white transition-colors block">
                                {item.label}
                              </span>
                            </div>
                            <ArrowRight className="w-3 h-3 text-[oklch(0.35_0.01_250)] group-hover:text-[oklch(0.75_0.18_195)] transition-colors shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {!hasData && (
                    <div className="flex items-center justify-center gap-2 text-[10px] text-[oklch(0.40_0.01_250)] py-1">
                      <Zap className="w-3 h-3" />
                      <span>Upload a spreadsheet to unlock full analysis</span>
                    </div>
                  )}
                </motion.div>
              )}

              {/* ===== MESSAGE LIST ===== */}
              {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}

              {/* ===== TYPING INDICATOR ===== */}
              <AnimatePresence>
                {isTyping && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="flex gap-3"
                  >
                    <div className="w-7 h-7 rounded-lg bg-[oklch(0.75_0.18_195/0.2)] flex items-center justify-center shrink-0">
                      <Bot className="w-3.5 h-3.5 text-[oklch(0.75_0.18_195)]" />
                    </div>
                    <div className="glass-panel-light rounded-2xl px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-[oklch(0.75_0.18_195)] pulse-cyan" />
                        <div className="w-1.5 h-1.5 rounded-full bg-[oklch(0.75_0.18_195)] pulse-cyan" style={{ animationDelay: '0.3s' }} />
                        <div className="w-1.5 h-1.5 rounded-full bg-[oklch(0.75_0.18_195)] pulse-cyan" style={{ animationDelay: '0.6s' }} />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* --- Quick Action Categories (visible after first message, when data loaded) --- */}
            <AnimatePresence>
              {hasData && messages.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="shrink-0 overflow-hidden border-t border-[oklch(0.20_0.02_250)]"
                >
                  <div className="px-3 py-2 space-y-1">
                    <div className="flex items-center gap-1.5 mb-1">
                      <Sparkles className="w-3 h-3 text-[oklch(0.75_0.18_195)]" />
                      <span className="text-[10px] font-medium text-[oklch(0.55_0.10_195)] uppercase tracking-wider">Actions</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {['Summarize data', 'Find duplicates', 'Detect anomalies', 'VLOOKUP', 'Clean data', 'Fix dates', 'What-if'].map((prompt) => (
                        <button
                          key={prompt}
                          onClick={() => sendMessage(prompt)}
                          className="px-2.5 py-1 text-[10px] rounded-lg bg-[oklch(0.75_0.18_195/0.06)] text-[oklch(0.70_0.02_250)] border border-[oklch(0.75_0.18_195/0.1)] hover:bg-[oklch(0.75_0.18_195/0.12)] hover:text-[oklch(0.75_0.18_195)] hover:border-[oklch(0.75_0.18_195/0.2)] transition-all"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* --- Input Area --- */}
            <div className="shrink-0 p-3 border-t border-[oklch(0.25_0.03_250)]">
              <div className="relative flex items-end gap-2 rounded-xl glass-panel p-1.5 transition-all focus-within:cyan-border-glow">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={hasData ? 'Ask about formulas, cleanup, or analysis...' : 'Ask me anything about Excel...'}
                  rows={1}
                  className="flex-1 bg-transparent text-sm text-white placeholder-[oklch(0.45_0.01_250)] resize-none outline-none px-3 py-2.5 max-h-32 min-h-[36px] scrollbar-thin"
                  onInput={(e) => {
                    const target = e.target as HTMLTextAreaElement;
                    target.style.height = 'auto';
                    target.style.height = Math.min(target.scrollHeight, 128) + 'px';
                  }}
                />
                <button
                  onClick={() => sendMessage(input)}
                  disabled={!input.trim() || isTyping}
                  className="h-9 w-9 rounded-lg bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] flex items-center justify-center hover:bg-[oklch(0.80_0.18_195)] disabled:opacity-30 disabled:cursor-not-allowed transition-all shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[10px] text-[oklch(0.40_0.01_250)] mt-1.5 text-center">
                {hasData ? 'AI-powered formulas, analysis & data insights' : 'Type a question or upload a file to get started'}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
