'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send,
  Bot,
  User,
  Sparkles,
  Copy,
  Check,
  MessageSquare,
  Trash2,
  ChevronDown,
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

const QUICK_PROMPTS = [
  'Summarize my data',
  'Find duplicates',
  'Detect anomalies',
  'Generate a VLOOKUP',
  'Clean the data',
];

export function ChatPanel() {
  const [input, setInput] = useState('');
  const [showQuick, setShowQuick] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const {
    messages,
    addMessage,
    setTyping,
    isTyping,
    stats,
    headers,
    processedData,
  } = useExcelCopilotStore();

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
      addMessage('assistant', data.response);
    } catch {
      addMessage('system', 'Failed to get a response. Please try again.');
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

  return (
    <div className="flex flex-col h-full">
      {/* Chat Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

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

      {/* Quick Prompts */}
      <AnimatePresence>
        {showQuick && processedData && (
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
              {QUICK_PROMPTS.map((prompt) => (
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
        <div className="relative flex items-end gap-2 rounded-xl glass-panel p-1.5 transition-all focus-within:cyan-border-glow">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about formulas, cleanup, or analysis..."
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
          AI-powered formula generation and data analysis
        </p>
      </div>
    </div>
  );
}
