import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, FileText, Layers } from 'lucide-react';

export default function SourceCitation({ sources = [] }) {
  const [isOpen, setIsOpen] = useState(false);

  if (!sources || sources.length === 0) return null;

  return (
    <div className="mt-3 pt-3 border-t border-slate-800/80">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 transition-colors"
      >
        <BookOpen className="w-3.5 h-3.5" />
        <span>Grounded Sources ({sources.length})</span>
        {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      {isOpen && (
        <div className="mt-2.5 space-y-2">
          {sources.map((src, idx) => (
            <div
              key={idx}
              className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 text-xs text-slate-300 space-y-1"
            >
              <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                <span className="flex items-center space-x-1.5 text-indigo-300">
                  <FileText className="w-3 h-3" />
                  <span>Source #{idx + 1}</span>
                </span>
                <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-semibold">
                  Page {src.pageNumber || 1}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 italic line-clamp-3 bg-slate-950/40 p-2 rounded-lg border border-slate-900">
                "{src.snippet}"
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
