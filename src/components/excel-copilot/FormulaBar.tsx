'use client';

import { useState, useRef, useEffect } from 'react';
import { FunctionSquare, Sparkles, X, ChevronRight } from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { motion, AnimatePresence } from 'framer-motion';

export function FormulaBar() {
  const {
    formulaBarValue,
    setFormulaBarValue,
    selectedCellRef,
    setSelectedCellRef,
    processedData,
    headers,
    stats,
    addMessage,
    setChatOpen,
    setTyping,
    addChainLog,
  } = useExcelCopilotStore();

  const [showCopilotHint, setShowCopilotHint] = useState(false);
  const [copilotDesc, setCopilotDesc] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const hasData = processedData !== null && processedData.length > 0;

  // Generate description from COPILOT formula
  useEffect(() => {
    const val = formulaBarValue;
    if (val.startsWith('=COPILOT(') && val.endsWith(')')) {
      // Extract the instruction from COPILOT("instruction", range)
      const match = val.match(/=COPILOT\s*\(\s*"([^"]+)"/i);
      if (match) {
        setCopilotDesc(match[1]);
        setShowCopilotHint(true);
        return;
      }
    }
    // Regular formula hint
    if (val.startsWith('=')) {
      const fnMatch = val.match(/^=(\w+)/);
      if (fnMatch) {
        const fn = fnMatch[1].toUpperCase();
        const hints: Record<string, string> = {
          VLOOKUP: 'Vertical lookup — searches first column of a range',
          XLOOKUP: 'Flexible lookup — searches any direction',
          SUMIF: 'Conditional sum based on criteria',
          COUNTIF: 'Count cells matching criteria',
          AVERAGEIF: 'Average cells matching criteria',
          INDEX: 'Returns value at a specific position',
          MATCH: 'Returns position of a value in a range',
          IF: 'Conditional logic — returns different values based on condition',
          TRIM: 'Removes extra whitespace from text',
          CONCAT: 'Combines text from multiple cells',
          TEXT: 'Formats a number as text with a specific format',
          SUM: 'Adds all numbers in a range',
          AVERAGE: 'Calculates the average of numbers',
          COUNTA: 'Counts non-empty cells',
          UNIQUE: 'Returns unique values from a range',
          TEXTSPLIT: 'Splits text into columns based on delimiter',
          COPILOT: 'AI-powered cell operation — describe what you want',
        };
        setCopilotDesc(hints[fn] || `${fn} function`);
        setShowCopilotHint(true);
        return;
      }
    }
    setShowCopilotHint(false);
    setCopilotDesc('');
  }, [formulaBarValue]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (formulaBarValue.startsWith('=COPILOT(')) {
        // Execute COPILOT formula via chat
        const match = formulaBarValue.match(/=COPILOT\s*\(\s*"([^"]+)"/i);
        if (match) {
          const instruction = match[1];
          addMessage('user', instruction);
          setTyping(true);
          setChatOpen(true);
          addChainLog('COPILOT Formula', `> Executing: ${formulaBarValue}`);

          fetch('/api/copilot-chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: instruction, stats, headers }),
          })
            .then(r => r.json())
            .then(data => {
              if (data.error) {
                addMessage('system', `Error: ${data.error}`);
              } else {
                addMessage('assistant', data.response);
              }
            })
            .catch(() => {
              addMessage('system', 'Failed to execute COPILOT formula.');
            })
            .finally(() => setTyping(false));
        }
      } else if (formulaBarValue.startsWith('=')) {
        // Regular formula - explain it
        addMessage('user', `Explain this formula: ${formulaBarValue}`);
        setChatOpen(true);
      }
    }
  };

  return (
    <div className="h-10 border-b border-[oklch(0.25_0.03_250)] flex items-center px-2 bg-[oklch(0.10_0.015_250/0.5)] shrink-0 relative">
      {/* fx indicator */}
      <div className="w-10 text-center border-r border-[oklch(0.25_0.03_250)] mr-2">
        <FunctionSquare className="w-3.5 h-3.5 text-[oklch(0.55_0.10_195)] mx-auto" />
      </div>

      {/* Cell reference */}
      <div className="w-16 text-center text-[11px] font-mono text-[oklch(0.55_0.01_250)] border-r border-[oklch(0.25_0.03_250)] mr-2 py-1">
        {selectedCellRef}
      </div>

      {/* Formula input */}
      <div className="flex-1 relative">
        <input
          ref={inputRef}
          type="text"
          value={formulaBarValue}
          onChange={(e) => setFormulaBarValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={hasData ? '=COPILOT("instruction", A1) or type any formula...' : 'Upload data to use the formula bar'}
          className="w-full bg-transparent text-sm font-mono text-[oklch(0.90_0.01_250)] placeholder-[oklch(0.35_0.02_250)] focus:outline-none"
          disabled={!hasData}
        />

        {/* COPILOT hint tooltip */}
        <AnimatePresence>
          {showCopilotHint && copilotDesc && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              className="absolute left-0 top-full mt-1 z-50 px-3 py-1.5 rounded-lg glass-panel text-[10px] text-[oklch(0.75_0.18_195)] max-w-xs whitespace-nowrap flex items-center gap-1.5"
            >
              {formulaBarValue.startsWith('=COPILOT(') ? (
                <Sparkles className="w-3 h-3" />
              ) : null}
              {copilotDesc}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Clear button */}
      {formulaBarValue && (
        <button
          onClick={() => setFormulaBarValue('')}
          className="ml-2 h-6 w-6 flex items-center justify-center rounded text-[oklch(0.45_0.01_250)] hover:text-white hover:bg-[oklch(0.22_0.04_250)] transition-all"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}
