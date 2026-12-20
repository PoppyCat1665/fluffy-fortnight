import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export function ElapsedTimer({ isRunning, className = '' }) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!isRunning) {
      setElapsedMs(0);
      return;
    }
    const start = Date.now();
    setElapsedMs(0);
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 100);
    return () => window.clearInterval(id);
  }, [isRunning]);

  if (!isRunning) return null;

  const seconds = (elapsedMs / 1000).toFixed(1);

  return (
    <span
      className={`inline-flex items-center gap-1 font-mono text-xs text-slate-400 tabular-nums ${className}`}
      aria-live="off"
    >
      <Clock className="w-3.5 h-3.5 text-cyan-400" />
      {seconds}s
    </span>
  );
}
