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
  FileSpreadsheet,
  FunctionSquare,
  Paintbrush,
  Search,
  CalendarDays,
  Type,
  BarChart3,
  Filter,
  SortAsc,
  Zap,
  HelpCircle,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  X,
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
        <span className="text-[10px] font-mono font-medium text-[oklch(0.55_0.10_195)] uppercase tracking-wider">{language}</span>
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
            ? 'bg-[oklch(0.75_0.18_195/0.1)]'
            : 'bg-[oklch(0.75_0.18_195/0.2)]'
        }`}
      >
        {isUser ? (
          <User className="w-3.5 h-3.5 text-[oklch(0.75_0.18_195)]" />
        ) : (
          <Bot className="w-3.5 h-3.5 text-[oklch(0.75_0.18_195)]" />
        )}
      </div>

      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-[oklch(0.75_0.18_195/0.12)] text-[oklch(0.95_0.01_250)] border border-[oklch(0.75_0.18_195/0.15)]'
            : isSystem
            ? 'bg-[oklch(0.75_0.18_195/0.05)] text-[oklch(0.80_0.01_250)] border border-[oklch(0.75_0.18_195/0.08)]'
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

// Categorized quick actions for when data IS loaded
const DATA_QUICK_ACTIONS = [
  {
    category: 'Analyze',
    icon: BarChart3,
    actions: ['Summarize my data', 'Detect anomalies', 'Find duplicates'],
  },
  {
    category: 'Formulas',
    icon: FunctionSquare,
    actions: ['Generate a VLOOKUP', 'Create SUMIF formula', 'Write IF condition'],
  },
  {
    category: 'Cleanup',
    icon: Paintbrush,
    actions: ['Clean the data', 'Fix date formats', 'Standardize text'],
  },
  {
    category: 'Transform',
    icon: Type,
    actions: ['Extract text from column', 'Split text into columns', 'Remove special characters'],
  },
];

// Helpful suggestions when NO data is loaded
const NO_DATA_SUGGESTIONS = [
  {
    icon: FileSpreadsheet,
    title: 'Upload a File',
    description: 'Drag & drop or click to upload .xlsx, .xls, or .csv files',
  },
  {
    icon: FunctionSquare,
    title: 'Get Formula Help',
    description: 'Ask me about VLOOKUP, XLOOKUP, IF, SUMIF, and more',
  },
  {
    icon: Paintbrush,
    title: 'Clean Your Data',
    description: 'Trim whitespace, fix cases, handle missing values',
  },
  {
    icon: Search,
    title: 'Find Issues',
    description: 'Detect duplicates, anomalies, and data quality problems',
  },
];

export function ChatPanel() {
  const [input, setInput] = useState('');
  const [showQuick, setShowQuick] = useState(true);
  const [expandedCategory, setExpandedCategory] = useState<string | null>('Analyze');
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
    setShowQuick(false);

    addMessage('user', text);
    setTyping(true);

    try {
      const res = await fetch('/api/copilot-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, stats, headers }),
      });
      const data = await res.json();
      if (data.error) {
        addMessage('system', `Error: ${data.error}`);
      } else {
        addMessage('assistant', data.response);
      }
    } catch {
      addMessage('system', 'Failed to get a response. Please check your connection and try again.');
    } finally {
      setTyping(false);
    }
  }, [addMessage, setTyping, stats, headers]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleClearChat = () => {
    clearMessages();
    setShowQuick(true);
  };

  const toggleCategory = (cat: string) => {
    setExpandedCategory(expandedCategory === cat ? null : cat);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Chat Messages Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
        {messages.length === 0 && !hasData && (
          /* Welcome state — no data, no messages */
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex flex-col items-center justify-center h-full text-center px-2"
          >
            <div className="w-14 h-14 rounded-2xl bg-[oklch(0.75_0.18_195/0.1)] flex items-center justify-center mb-4 cyan-glow">
              <Bot className="w-7 h-7 text-[oklch(0.75_0.18_195)]" />
            </div>
            <h2 className="text-base font-bold text-white mb-1">Excel Copilot</h2>
            <p className="text-xs text-[oklch(0.55_0.01_250)] mb-6 max-w-[220px] leading-relaxed">
              Your AI-powered assistant for formulas, cleanup, and data analysis
            </p>

            <div className="w-full space-y-2">
              {NO_DATA_SUGGESTIONS.map((item, i) => (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.08 }}
                  className="flex items-start gap-3 p-3 rounded-xl bg-[oklch(0.75_0.18_195/0.03)] border border-[oklch(0.25_0.03_250)] hover:border-[oklch(0.75_0.18_195/0.15)] transition-all text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-[oklch(0.75_0.18_195/0.1)] flex items-center justify-center shrink-0 mt-0.5">
                    <item.icon className="w-4 h-4 text-[oklch(0.75_0.18_195)]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white mb-0.5">{item.title}</p>
                    <p className="text-[10px] text-[oklch(0.55_0.01_250)] leading-relaxed">{item.description}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-2 text-[10px] text-[oklch(0.40_0.01_250)]">
              <Zap className="w-3 h-3" />
              <span>Upload a spreadsheet to unlock full analysis</span>
            </div>
          </motion.div>
        )}

        {messages.length === 0 && hasData && (
          /* Data loaded, show quick actions */
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="flex flex-col h-full"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-[oklch(0.75_0.18_195/0.15)] flex items-center justify-center cyan-glow">
                <Sparkles className="w-4 h-4 text-[oklch(0.75_0.18_195)]" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white leading-none">What can I help with?</h2>
                <p className="text-[10px] text-[oklch(0.50_0.01_250)] mt-0.5">
                  {processedData.length} rows, {headers.length} columns loaded
                </p>
              </div>
            </div>

            <div className="space-y-1.5 flex-1 overflow-y-auto scrollbar-thin">
              {DATA_QUICK_ACTIONS.map((cat, catIdx) => (
                <div key={cat.category}>
                  <button
                    onClick={() => toggleCategory(cat.category)}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[oklch(0.75_0.18_195/0.05)] transition-all text-left group"
                  >
                    <cat.icon className="w-3.5 h-3.5 text-[oklch(0.60_0.08_195)] group-hover:text-[oklch(0.75_0.18_195)] transition-colors" />
                    <span className="text-xs font-medium text-[oklch(0.70_0.01_250)] group-hover:text-white transition-colors flex-1">
                      {cat.category}
                    </span>
                    {expandedCategory === cat.category ? (
                      <ChevronDown className="w-3 h-3 text-[oklch(0.45_0.01_250)]" />
                    ) : (
                      <ChevronRight className="w-3 h-3 text-[oklch(0.45_0.01_250)]" />
                    )}
                  </button>
                  <AnimatePresence>
                    {expandedCategory === cat.category && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="pl-8 pr-2 pb-2 space-y-1">
                          {cat.actions.map((action) => (
                            <button
                              key={action}
                              onClick={() => sendMessage(action)}
                              className="w-full text-left px-3 py-1.5 text-[11px] rounded-lg text-[oklch(0.65_0.02_250)] hover:text-[oklch(0.75_0.18_195)] hover:bg-[oklch(0.75_0.18_195/0.06)] transition-all"
                            >
                              {action}
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Render messages */}
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

        {/* Typing indicator */}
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

      {/* Quick Prompts Bar (shows after first data load and messages exist) */}
      <AnimatePresence>
        {showQuick && hasData && messages.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="px-4 pb-2"
          >
            <div className="flex items-center gap-1.5 mb-2">
              <Sparkles className="w-3 h-3 text-[oklch(0.75_0.18_195)]" />
              <span className="text-[10px] font-medium text-[oklch(0.55_0.10_195)] uppercase tracking-wider">Quick Actions</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['Summarize my data', 'Find duplicates', 'Detect anomalies', 'Generate a VLOOKUP', 'Clean the data'].map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => sendMessage(prompt)}
                  className="px-2.5 py-1 text-[11px] rounded-lg bg-[oklch(0.75_0.18_195/0.06)] text-[oklch(0.70_0.02_250)] border border-[oklch(0.75_0.18_195/0.1)] hover:bg-[oklch(0.75_0.18_195/0.12)] hover:text-[oklch(0.75_0.18_195)] hover:border-[oklch(0.75_0.18_195/0.2)] transition-all"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input Area */}
      <div className="p-3 border-t border-[oklch(0.25_0.03_250)]">
        {/* Clear chat button when messages exist */}
        {messages.length > 0 && (
          <div className="flex justify-end mb-1.5">
            <button
              onClick={handleClearChat}
              className="flex items-center gap-1 text-[10px] text-[oklch(0.40_0.01_250)] hover:text-[oklch(0.65_0.08_195)] transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              Clear chat
            </button>
          </div>
        )}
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
          {hasData ? 'AI-powered formula generation and data analysis' : 'Type a question or upload a file to get started'}
        </p>
      </div>
    </div>
  );
}
