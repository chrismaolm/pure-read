import React, { useState } from 'react';
import { Sparkles, Send, AlertCircle, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';

interface InitialPromptProps {
  onSubmit: (prompt: string, files: { data: string; mimeType: string; name: string }[]) => void;
  isLoading: boolean;
  error?: string | null;
  onDismissError?: () => void;
}

export function InitialPrompt({ onSubmit, isLoading, error, onDismissError }: InitialPromptProps) {
  const [prompt, setPrompt] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim()) {
      onSubmit(prompt, []);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl w-full mx-auto p-6"
    >
      <div className="mb-12 text-center">
        <h1 className="text-[42px] font-[300] text-ink mb-4 tracking-normal" style={{ fontFamily: '"FZShouJinTi-S10S", "FZShouJinTi", "STXingkai", "Kaiti", serif' }}>向死而生</h1>
      </div>

      <div className="bg-white/5 backdrop-blur-2xl rounded-[16px] shadow-2xl shadow-black/80 border border-white/10 overflow-hidden transition-all duration-300 focus-within:shadow-[0_25px_50px_rgba(0,0,0,0.5)] focus-within:bg-white/10 max-w-[600px] mx-auto relative group">
        <form onSubmit={handleSubmit} className="relative flex flex-col">
          <textarea
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (error && onDismissError) onDismissError();
            }}
            placeholder="Paste your text here to remove links, extra symbols, and intelligently add paragraphs..."
            className="w-full min-h-[220px] max-h-[50vh] resize-y overflow-y-auto custom-scrollbar border-0 bg-transparent p-6 pb-16 text-[14px] font-sans text-ink placeholder:text-muted focus:ring-0 outline-none"
            onKeyDown={(e) => {
               if (e.key === 'Enter' && !e.shiftKey) {
                 e.preventDefault();
                 handleSubmit(e);
               }
            }}
          />

          <div className="absolute bottom-4 right-4 flex items-center gap-2">
            <button
              type="submit"
              disabled={isLoading || !prompt.trim()}
              className={cn(
                "flex items-center justify-center p-2 rounded-full transition-all duration-300",
                isLoading || !prompt.trim()
                  ? "text-muted/20 cursor-not-allowed bg-transparent"
                  : "bg-surface text-ink hover:text-accent hover:scale-105 shadow-md border border-border/50"
              )}
              title="Write"
            >
              {isLoading ? (
                <Sparkles className="w-5 h-5 animate-pulse text-accent" />
              ) : (
                <Send className="w-5 h-5" />
              )}
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="max-w-[600px] mx-auto mt-4 flex items-start gap-2.5 rounded-[12px] bg-red-500/10 border border-red-400/20 px-4 py-3 text-[13px] text-red-300 backdrop-blur-md">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
          <span className="flex-1 leading-relaxed">{error}</span>
          {onDismissError && (
            <button
              type="button"
              onClick={onDismissError}
              className="text-red-300/70 hover:text-red-200 p-0.5 bg-transparent border-none cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
}
