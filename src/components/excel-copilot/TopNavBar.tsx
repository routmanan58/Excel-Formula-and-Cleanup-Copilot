'use client';

import { useState } from 'react';
import {
  Sparkles,
  Search,
  Share2,
  Settings,
  HelpCircle,
  MessageSquare,
  X,
} from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import type { TopNavTab } from '@/app/types';
import { motion, AnimatePresence } from 'framer-motion';
import { SessionBar } from '@/components/auth/AuthPortal';

const NAV_TABS: { id: TopNavTab; label: string }[] = [
  { id: 'file', label: 'File' },
  { id: 'edit', label: 'Edit' },
  { id: 'insert', label: 'Insert' },
  { id: 'data', label: 'Data' },
  { id: 'review', label: 'Review' },
];

export function TopNavBar() {
  const { processedData, cleanupHistory, stats, headers, isProcessing, chatOpen, setChatOpen, messages, addMessage } = useExcelCopilotStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeNav, setActiveNav] = useState<TopNavTab | null>(null);

  const hasData = processedData !== null && processedData.length > 0;

  const handleSearch = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      addMessage('user', searchQuery.trim());
      setChatOpen(true);
      setSearchOpen(false);
      setSearchQuery('');
    }
  };

  return (
    <header className="relative z-30 h-12 border-b border-[oklch(0.25_0.03_250)] flex items-center justify-between px-4 shrink-0 bg-[oklch(0.10_0.015_250/0.8)] backdrop-blur-md">
      {/* Left: Logo + Nav */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[oklch(0.75_0.18_195/0.15)] flex items-center justify-center cyan-glow">
            <Sparkles className="w-4 h-4 text-[oklch(0.75_0.18_195)]" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white tracking-tight leading-none">Excel Copilot</h1>
            <p className="text-[9px] text-[oklch(0.45_0.01_250)] leading-none mt-0.5">Formula & Cleanup Assistant</p>
          </div>
        </div>

        {/* Nav Tabs */}
        <nav className="hidden md:flex items-center gap-1 ml-4">
          {NAV_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveNav(activeNav === tab.id ? null : tab.id)}
              className={`text-[11px] font-medium px-2.5 py-1 rounded transition-all ${
                activeNav === tab.id
                  ? 'text-[oklch(0.75_0.18_195)] bg-[oklch(0.75_0.18_195/0.08)]'
                  : 'text-[oklch(0.55_0.01_250)] hover:text-[oklch(0.80_0.01_250)] hover:bg-[oklch(0.22_0.04_250)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Center: Search */}
      <div className="flex-1 max-w-md mx-6 hidden md:block">
        <AnimatePresence>
          {searchOpen ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative"
            >
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[oklch(0.50_0.01_250)]" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearch}
                placeholder="Search commands or ask AI..."
                className="w-full h-8 pl-9 pr-8 text-sm rounded-full bg-[oklch(0.16_0.02_250)] border border-[oklch(0.25_0.03_250)] text-white placeholder-[oklch(0.45_0.01_250)] focus:outline-none focus:border-[oklch(0.55_0.10_195)] focus:ring-1 focus:ring-[oklch(0.55_0.10_195/0.3)] transition-all"
              />
              <button
                onClick={() => { setSearchOpen(false); setSearchQuery(''); }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[oklch(0.45_0.01_250)] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ) : (
            <button
              onClick={() => setSearchOpen(true)}
              className="w-full h-8 flex items-center gap-2 px-3 rounded-full bg-[oklch(0.14_0.02_250)] border border-[oklch(0.25_0.03_250)] text-[oklch(0.45_0.01_250)] hover:text-[oklch(0.60_0.01_250)] hover:border-[oklch(0.35_0.05_250)] transition-all"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="text-sm">Search commands or ask AI...</span>
            </button>
          )}
        </AnimatePresence>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        {hasData && (
          <div className="hidden lg:flex items-center gap-1.5 text-[10px] text-[oklch(0.50_0.01_250)]">
            <span className="px-2 py-0.5 rounded bg-[oklch(0.22_0.04_250)] font-mono">{processedData.length} rows</span>
            <span className="px-2 py-0.5 rounded bg-[oklch(0.22_0.04_250)] font-mono">{headers.length} cols</span>
          </div>
        )}

        {/* Chat toggle */}
        <button
          onClick={() => setChatOpen(!chatOpen)}
          className={`h-8 w-8 flex items-center justify-center rounded-lg transition-all ${
            chatOpen
              ? 'bg-[oklch(0.75_0.18_195/0.15)] text-[oklch(0.75_0.18_195)]'
              : 'text-[oklch(0.50_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)]'
          }`}
          title={chatOpen ? 'Hide copilot chat' : 'Show copilot chat'}
        >
          <MessageSquare className="w-4 h-4" />
        </button>

        <button className="h-8 px-3 text-[11px] font-medium rounded-full bg-[oklch(0.75_0.18_195)] text-[oklch(0.08_0.01_250)] hover:opacity-90 transition-opacity flex items-center gap-1.5">
          <Share2 className="w-3 h-3" />
          <span className="hidden sm:inline">Share</span>
        </button>

        <div className="flex gap-1 text-[oklch(0.50_0.01_250)]">
          <button className="h-8 w-8 flex items-center justify-center rounded-lg hover:text-white hover:bg-[oklch(0.22_0.04_250)] transition-all">
            <HelpCircle className="w-4 h-4" />
          </button>
          <button className="h-8 w-8 flex items-center justify-center rounded-lg hover:text-white hover:bg-[oklch(0.22_0.04_250)] transition-all">
            <Settings className="w-4 h-4" />
          </button>
        </div>

        <div className={`w-2 h-2 rounded-full ${isProcessing ? 'bg-[oklch(0.80_0.18_85)] pulse-cyan' : 'bg-[oklch(0.65_0.15_160)]'}`} />

        <SessionBar />
      </div>
    </header>
  );
}
