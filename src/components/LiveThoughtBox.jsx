import React, { useEffect, useRef, useState } from 'react';
import { Brain, ChevronDown } from 'lucide-react';

export function LiveThoughtBox({ thoughts, title = 'AI Thought Process (Live)' }) {
  const [isOpen, setIsOpen] = useState(true);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [thoughts, isOpen]);

  if (!thoughts) return null;

  return (
    <div className="w-full rounded-xl border border-indigo-500/35 bg-slate-950/90 text-left overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        className="w-full min-h-[36px] px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-indigo-300 hover:bg-slate-900/80 transition-colors"
      >
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Brain className="w-3.5 h-3.5 text-indigo-400 animate-pulse shrink-0" />
          <span>{title}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-200 shrink-0 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>
      {isOpen && (
        <div
          ref={scrollRef}
          className="max-h-44 overflow-y-auto px-3 pb-3 pt-2 border-t border-slate-800/80 text-xs text-slate-300 font-thai whitespace-pre-wrap leading-relaxed"
        >
          {thoughts}
        </div>
      )}
    </div>
  );
}
