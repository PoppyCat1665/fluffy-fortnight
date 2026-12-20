import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Grid3X3,
  Hand,
  Highlighter,
  PenLine,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';

const STORAGE_PREFIX = 'studyforge_drawing_v1:';
const PALM_REJECTION_KEY = 'studyforge_palm_rejection_v1';

const PEN_COLORS = [
  { id: 'white', value: '#f8fafc', label: 'White' },
  { id: 'cyan', value: '#38bdf8', label: 'Cyan' },
  { id: 'indigo', value: '#818cf8', label: 'Indigo' },
  { id: 'amber', value: '#fbbf24', label: 'Amber' },
  { id: 'emerald', value: '#34d399', label: 'Emerald' },
  { id: 'rose', value: '#fb7185', label: 'Rose' },
];

const BRUSH_SIZES = [
  { id: 'sm', size: 2.5, label: 'Fine' },
  { id: 'md', size: 5, label: 'Medium' },
  { id: 'lg', size: 10, label: 'Bold' },
];

export function DrawingBoard({
  storageKey,
  title = 'Scratchpad',
  heightClass = 'h-[320px] sm:h-[380px]',
  onChangeHasContent,
  onClose,
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const isDrawingRef = useRef(false);
  const activePointerIdRef = useRef(null);
  const lastPointRef = useRef(null);
  const historyRef = useRef([]);

  const [tool, setTool] = useState('pen'); // 'pen' | 'highlighter' | 'eraser'
  const [color, setColor] = useState('#38bdf8');
  const [brushSize, setBrushSize] = useState(5);
  const [bgStyle, setBgStyle] = useState('grid'); // 'grid' | 'dots' | 'blank'
  const [canUndo, setCanUndo] = useState(false);
  const [palmRejection, setPalmRejection] = useState(() => {
    try {
      return localStorage.getItem(PALM_REJECTION_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const togglePalmRejection = () => {
    setPalmRejection((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PALM_REJECTION_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const saveCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      localStorage.setItem(`${STORAGE_PREFIX}${storageKey}`, dataUrl);
      onChangeHasContent?.(true);
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [storageKey, onChangeHasContent]);

  const restoreFromDataUrl = useCallback((dataUrl) => {
    const canvas = canvasRef.current;
    if (!canvas || !dataUrl) return;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      const dpr = window.devicePixelRatio || 1;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      ctx.restore();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    img.src = dataUrl;
  }, []);

  // Size canvas sharply for HiDPI / iPad Retina and load saved drawing
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resize = (preserveCurrent = false) => {
      const snapshot = preserveCurrent ? canvas.toDataURL('image/png') : null;
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (snapshot) {
        restoreFromDataUrl(snapshot);
      } else {
        try {
          const saved = localStorage.getItem(`${STORAGE_PREFIX}${storageKey}`);
          if (saved) {
            restoreFromDataUrl(saved);
            onChangeHasContent?.(true);
          } else {
            onChangeHasContent?.(false);
          }
        } catch {
          // Ignore
        }
      }
    };

    historyRef.current = [];
    setCanUndo(false);
    resize(false);

    const onWinResize = () => resize(true);
    window.addEventListener('resize', onWinResize);
    return () => window.removeEventListener('resize', onWinResize);
  }, [storageKey, restoreFromDataUrl, onChangeHasContent]);

  const getPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: e.pressure && e.pressure > 0 ? e.pressure : 0.5,
    };
  };

  const pushHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const snap = canvas.toDataURL('image/png');
      historyRef.current.push(snap);
      if (historyRef.current.length > 25) historyRef.current.shift();
      setCanUndo(true);
    } catch {
      // Ignore
    }
  };

  const handlePointerDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Palm rejection: ignore touch when Pencil-Only mode is enabled
    if (palmRejection && e.pointerType === 'touch') return;
    // Ignore secondary touches (e.g. palm landing while drawing)
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) return;

    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    canvas.setPointerCapture?.(e.pointerId);
    pushHistory();
    isDrawingRef.current = true;
    lastPointRef.current = getPoint(e);

    // Draw a single dot for quick taps
    const ctx = canvas.getContext('2d');
    const pt = lastPointRef.current;
    ctx.save();
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,1)';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, brushSize * 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, brushSize * 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(1, brushSize * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const handlePointerMove = (e) => {
    if (!isDrawingRef.current) return;
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;
    if (palmRejection && e.pointerType === 'touch') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.preventDefault();

    const ctx = canvas.getContext('2d');
    const prev = lastPointRef.current;
    const curr = getPoint(e);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = brushSize * 3.6;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else if (tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = brushSize * 3.2;
      ctx.strokeStyle = color;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      const pressureFactor = e.pointerType === 'pen' ? 0.6 + curr.pressure * 0.8 : 1;
      ctx.lineWidth = brushSize * pressureFactor;
      ctx.strokeStyle = color;
    }

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();
    ctx.restore();

    lastPointRef.current = curr;
  };

  const handlePointerUp = (e) => {
    if (activePointerIdRef.current !== null && e?.pointerId !== undefined && e.pointerId !== activePointerIdRef.current) {
      return;
    }
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    activePointerIdRef.current = null;
    lastPointRef.current = null;
    saveCanvas();
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || historyRef.current.length === 0) return;
    const prevUrl = historyRef.current.pop();
    setCanUndo(historyRef.current.length > 0);
    restoreFromDataUrl(prevUrl);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${storageKey}`, prevUrl);
    } catch {
      // Ignore
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    pushHistory();
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    try {
      localStorage.removeItem(`${STORAGE_PREFIX}${storageKey}`);
    } catch {
      // Ignore
    }
    onChangeHasContent?.(false);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Composite over dark background so exported PNG looks clean
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const octx = out.getContext('2d');
    octx.fillStyle = '#090d16';
    octx.fillRect(0, 0, out.width, out.height);
    octx.drawImage(canvas, 0, 0);
    const link = document.createElement('a');
    const safeTitle = title.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 40) || 'drawing';
    link.download = `${safeTitle}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
  };

  const bgPatternStyle =
    bgStyle === 'grid'
      ? {
          backgroundImage:
            'linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }
      : bgStyle === 'dots'
      ? {
          backgroundImage: 'radial-gradient(rgba(148,163,184,0.28) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }
      : {};

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-slate-950 overflow-hidden shadow-lg flex flex-col">
      {/* Toolbar */}
      <div className="px-3 py-2 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Tools */}
          <button
            type="button"
            onClick={() => setTool('pen')}
            className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 ${
              tool === 'pen'
                ? 'bg-indigo-600 border-indigo-500 text-white'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title="Pen"
          >
            <PenLine className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Pen</span>
          </button>

          <button
            type="button"
            onClick={() => setTool('highlighter')}
            className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 ${
              tool === 'highlighter'
                ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title="Highlighter"
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setTool('eraser')}
            className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 ${
              tool === 'eraser'
                ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title="Eraser"
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-5 bg-slate-700 mx-0.5 hidden sm:inline-block" />

          {/* Colors */}
          <div className="flex items-center gap-1">
            {PEN_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setColor(c.value);
                  if (tool === 'eraser') setTool('pen');
                }}
                className={`w-6 h-6 rounded-full border-2 transition-transform ${
                  color === c.value && tool !== 'eraser'
                    ? 'border-white scale-110'
                    : 'border-slate-700 hover:scale-105'
                }`}
                style={{ backgroundColor: c.value }}
                aria-label={c.label}
                title={c.label}
              />
            ))}
          </div>

          <span className="w-px h-5 bg-slate-700 mx-0.5 hidden sm:inline-block" />

          {/* Brush sizes */}
          <div className="flex items-center gap-1">
            {BRUSH_SIZES.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBrushSize(b.size)}
                className={`min-h-[34px] min-w-[34px] rounded-lg border flex items-center justify-center ${
                  brushSize === b.size
                    ? 'bg-slate-700 border-indigo-400'
                    : 'bg-slate-800/80 border-slate-700 hover:bg-slate-700'
                }`}
                title={b.label}
              >
                <span
                  className="rounded-full bg-slate-200 block"
                  style={{ width: b.size + 3, height: b.size + 3 }}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePalmRejection}
            className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 ${
              palmRejection
                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
            title={
              palmRejection
                ? 'Palm rejection ON (Apple Pencil / mouse only)'
                : 'Palm rejection OFF (touch + pencil allowed)'
            }
          >
            <Hand className="w-3.5 h-3.5" />
            <span className="hidden md:inline">
              {palmRejection ? 'Pencil Only' : 'Palm Reject'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setBgStyle((s) => (s === 'grid' ? 'dots' : s === 'dots' ? 'blank' : 'grid'))
            }
            className="min-h-[38px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs inline-flex items-center gap-1"
            title={`Canvas background: ${bgStyle}`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span className="hidden md:inline capitalize">{bgStyle}</span>
          </button>

          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            className="min-h-[38px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border border-slate-700 text-slate-200 text-xs inline-flex items-center"
            title="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="min-h-[38px] px-2.5 rounded-lg bg-slate-800 hover:bg-rose-950/70 border border-slate-700 text-slate-300 hover:text-rose-300 text-xs inline-flex items-center"
            title="Clear canvas"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="min-h-[38px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-xs inline-flex items-center"
            title="Download PNG"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs inline-flex items-center"
              aria-label="Close drawing board"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Canvas Surface */}
      <div
        ref={containerRef}
        className={`relative w-full ${heightClass} bg-[#0b101d] select-none`}
        style={bgPatternStyle}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
        />
      </div>
    </div>
  );
}
