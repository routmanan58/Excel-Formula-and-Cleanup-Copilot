'use client';

import { useCallback, useState } from 'react';
import { Upload, FileSpreadsheet, X, CloudUpload } from 'lucide-react';
import { useExcelCopilotStore } from '@/lib/store';
import { motion, AnimatePresence } from 'framer-motion';

export function FileUploadZone() {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const {
    setFile,
    setRawData,
    setProcessedData,
    setStats,
    addMessage,
    setProcessing,
    resetData,
    fileName,
    fileSize,
    rawData,
    setFileBuffer,
    setHeaderRowIndex,
    setTotalRawRows,
  } = useExcelCopilotStore();

  const handleFile = useCallback(
    async (file: File) => {
      setError(null);
      setIsLoading(true);
      setProcessing(true);

      const formData = new FormData();
      formData.append('file', file);

      try {
        const res = await fetch('/api/process-file', {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          const err = await res.json();
          setError(err.error || 'Failed to process file');
          return;
        }

        const result = await res.json();

        resetData();
        setFile(file.name, file.size, file.type);
        setRawData(result.data, result.headers);
        setProcessedData(result.data);
        setStats(result.stats);

        // Save file buffer for header row re-processing
        const arrayBuf = await file.arrayBuffer();
        setFileBuffer(Array.from(new Uint8Array(arrayBuf)));
        if (result.headerRowIndex !== undefined) setHeaderRowIndex(result.headerRowIndex);
        if (result.totalRawRows) setTotalRawRows(result.totalRawRows);

        const skippedInfo = result.skippedRows > 0
          ? ` (skipped ${result.skippedRows} metadata row${result.skippedRows > 1 ? 's' : ''} above the header)`
          : '';

        addMessage(
          'system',
          `**${file.name}** loaded successfully. **${result.stats.totalRows} rows** and **${result.stats.totalCols} columns** detected.${skippedInfo}\n\nAsk me to summarize the data, generate formulas, or suggest cleanup operations.`
        );
      } catch {
        setError('Failed to upload. Please try again.');
      } finally {
        setIsLoading(false);
        setProcessing(false);
      }
    },
    [setFile, setRawData, setProcessedData, setStats, addMessage, setProcessing, resetData, setFileBuffer, setHeaderRowIndex, setTotalRawRows]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  if (rawData) return null;

  return (
    <div className="flex items-center justify-center h-full p-4 md:p-8">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-xl"
      >
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`relative group cursor-pointer rounded-2xl border-2 border-dashed transition-all duration-300 p-8 md:p-12 text-center
            ${isDragging
              ? 'border-[oklch(0.75_0.18_195)] bg-[oklch(0.75_0.18_195/0.08)] cyan-glow'
              : 'border-[oklch(0.30_0.04_250)] hover:border-[oklch(0.55_0.10_195)] hover:bg-[oklch(0.16_0.02_250/0.5)]'
            } glass-panel`}
          onClick={() => document.getElementById('file-input')?.click()}
        >
          <input
            id="file-input"
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
              e.target.value = '';
            }}
            className="hidden"
          />

          <motion.div
            animate={isDragging ? { scale: 1.1, y: -4 } : { scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            className="flex flex-col items-center gap-4"
          >
            <div className="relative">
              <div className={`w-20 h-20 rounded-2xl flex items-center justify-center transition-all duration-300 ${
                isDragging
                  ? 'bg-[oklch(0.75_0.18_195/0.15)]'
                  : 'bg-[oklch(0.22_0.04_250)]'
              }`}>
                {isLoading ? (
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                  >
                    <CloudUpload className="w-10 h-10 text-[oklch(0.75_0.18_195)]" />
                  </motion.div>
                ) : isDragging ? (
                  <Upload className="w-10 h-10 text-[oklch(0.75_0.18_195)]" />
                ) : (
                  <FileSpreadsheet className="w-10 h-10 text-[oklch(0.55_0.10_195)]" />
                )}
              </div>
              {isDragging && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[oklch(0.75_0.18_195)]"
                />
              )}
            </div>

            <div>
              <p className="text-lg font-semibold text-white mb-1">
                {isDragging ? 'Drop your file here' : 'Upload your spreadsheet'}
              </p>
              <p className="text-sm text-[oklch(0.60_0.01_250)]">
                Drag & drop or click to browse
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-[oklch(0.50_0.01_250)]">
              <span className="px-2 py-1 rounded bg-[oklch(0.22_0.04_250)] font-mono">.xlsx</span>
              <span className="px-2 py-1 rounded bg-[oklch(0.22_0.04_250)] font-mono">.xls</span>
              <span className="px-2 py-1 rounded bg-[oklch(0.22_0.04_250)] font-mono">.csv</span>
            </div>
          </motion.div>
        </div>

        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mt-4 p-3 rounded-xl bg-[oklch(0.65_0.22_25/0.1)] border border-[oklch(0.65_0.22_25/0.2)] flex items-center gap-2"
            >
              <X className="w-4 h-4 text-[oklch(0.65_0.22_25)]" />
              <span className="text-sm text-[oklch(0.75_0.15_25)]">{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {fileName && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-4 text-center text-xs text-[oklch(0.50_0.01_250)]"
          >
            Loaded: {fileName} ({(fileSize! / 1024).toFixed(1)} KB)
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
