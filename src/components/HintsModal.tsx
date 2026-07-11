import React, { useEffect } from 'react';
import { X, Info } from 'lucide-react';

interface HintsModalProps {
  open: boolean;
  onClose: () => void;
}

export default function HintsModal({ open, onClose }: HintsModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-slate-900/40 backdrop-blur-[1px]" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl mx-4 bg-white rounded-xl border border-slate-200 shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-800">SQL Expression Reference</h3>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 flex items-start gap-3">
          <Info className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
          <div className="flex-1 text-xs">
            <h4 className="font-semibold text-slate-700">SQL Expression Parser Quick Reference</h4>
            <p className="text-slate-500 mt-0.5 leading-relaxed">
              Use SQL syntax combinations to construct identifiers (e.g., custom Patient or Claim IDs).
              Refer to generated row data using column name references. Available equations:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5 mt-2.5 font-mono text-[11px] text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200/50">
              <div>
                <span className="text-blue-600 font-semibold">CONCAT(a, b, ...)</span> - Joins strings together
              </div>
              <div>
                <span className="text-blue-600 font-semibold">UPPER(str) / LOWER(str)</span> - Text casing
              </div>
              <div>
                <span className="text-blue-600 font-semibold">SUBSTR(str, start, length)</span> - Char slices (1-based)
              </div>
              <div>
                <span className="text-blue-600 font-semibold">YEAR(date_string)</span> - Extracts year from Date
              </div>
              <div>
                <span className="text-blue-600 font-semibold">RANDOM_INT(min, max)</span> - Random integers
              </div>
              <div>
                <span className="text-blue-600 font-semibold">SEQUENCE()</span> - Current index auto-numbering
              </div>
            </div>
            <p className="text-slate-400 mt-2 font-mono text-[10px]">
              Example: CONCAT('MEM-', UPPER(SUBSTR(last_name, 1, 3)), '-', YEAR(date_of_birth), '-', SEQUENCE())
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
