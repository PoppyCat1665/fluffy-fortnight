import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Grid3X3,
  Highlighter,
  PenLine,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

const STORAGE_PREFIX = 'studyforge_drawing_v1:';
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;

// Ref-counted lock so multiple mounted boards safely disable iOS text selection
let openBoardsCount = 0;
function lockBodySelection() {
  openBoardsCount += 1;
  document.body.classList.add('is-drawing-open');
}
function unlockBodySelection() {
  openBoardsCount = Math.max(0, openBoardsCount - 1);
  if (openBoardsCount === 0) {
    document.body.classList.remove('is-drawing-open');
  }
}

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

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function getTouchDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function getTouchMidpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function DrawingBoard({
  storageKey,
  title = 'Scratchpad',
  heightClass = 'h-[320px] sm:h-[380px]',
  onChangeHasContent,
  onClose,
}) {
  const canvasRef = useRef(null);
  const viewportRef = useRef(null);
  const isDrawingRef = useRef(false);
  const activePointerIdRef = useRef(null);
  const lastPointRef = useRef(null);
  const historyRef = useRef([]);

  // Automatic palm rejection: ignore touch ink while pen is active or within 800ms of last pen contact
  const lastPenTimeRef = useRef(0);
  const onChangeHasContentRef = useRef(onChangeHasContent);
  useEffect(() => {
    onChangeHasContentRef.current = onChangeHasContent;
  }, [onChangeHasContent]);

  // Two-finger pinch-zoom & pan tracking
  const activeTouchesRef = useRef(new Map());
  const pinchStartRef = useRef(null);
  const viewRef = useRef({ zoom: 1, panX: 0, panY: 0 });

  const [tool, setTool] = useState('pen'); // 'pen' | 'highlighter' | 'eraser'
  const [color, setColor] = useState('#38bdf8');
  const [brushSize, setBrushSize] = useState(5);
  const [bgStyle, setBgStyle] = useState('grid'); // 'grid' | 'dots' | 'blank'
  const [canUndo, setCanUndo] = useState(false);
  const [view, setView] = useState({ zoom: 1, panX: 0, panY: 0 });

  const updateView = useCallback((next) => {
    viewRef.current = next;
    setView(next);
  }, []);

  const saveCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      localStorage.setItem(`${STORAGE_PREFIX}${storageKey}`, dataUrl);
      onChangeHasContentRef.current?.(true);
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [storageKey]);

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

  // Disable iPadOS palm long-press text selection & callout while board is open
  useEffect(() => {
    lockBodySelection();
    window.getSelection?.()?.removeAllRanges?.();
    return () => unlockBodySelection();
  }, []);

  // Non-passive touchstart on viewport blocks iOS Safari magnifier/selection on palm contact
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const blockCallout = (e) => {
      e.preventDefault();
    };
    viewport.addEventListener('touchstart', blockCallout, { passive: false });
    viewport.addEventListener('touchmove', blockCallout, { passive: false });
    return () => {
      viewport.removeEventListener('touchstart', blockCallout);
      viewport.removeEventListener('touchmove', blockCallout);
    };
  }, []);

  // Size canvas sharply using layout clientWidth/clientHeight (immune to CSS scale animations)
  useEffect(() => {
    const canvas = canvasRef.current;
    const viewport = viewportRef.current;
    if (!canvas || !viewport) return;

    const resize = (preserveCurrent = false) => {
      const width = viewport.clientWidth;
      const height = viewport.clientHeight;
      if (width <= 0 || height <= 0) return;

      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.floor(width * dpr);
      const targetH = Math.floor(height * dpr);
      if (preserveCurrent && canvas.width === targetW && canvas.height === targetH) return;

      const snapshot = preserveCurrent && canvas.width > 0 ? canvas.toDataURL('image/png') : null;
      canvas.width = Math.max(1, targetW);
      canvas.height = Math.max(1, targetH);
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
            onChangeHasContentRef.current?.(true);
          } else {
            onChangeHasContentRef.current?.(false);
          }
        } catch {
          // Ignore
        }
      }
    };

    historyRef.current = [];
    setCanUndo(false);
    updateView({ zoom: 1, panX: 0, panY: 0 });
    resize(false);

    const observer =
      typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize(true)) : null;
    observer?.observe(viewport);
    const onWinResize = () => resize(true);
    window.addEventListener('resize', onWinResize);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', onWinResize);
    };
  }, [storageKey, restoreFromDataUrl, updateView]);

  // Map pointer straight into canvas logical space (exact 1:1 nib alignment at any zoom/pan/animation)
  const getCanvasPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const logicalW = canvas.width / dpr;
    const logicalH = canvas.height / dpr;
    const scaleX = rect.width > 0 ? logicalW / rect.width : 1;
    const scaleY = rect.height > 0 ? logicalH / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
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

  const handleZoomBy = (factor) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const { zoom, panX, panY } = viewRef.current;
    const nextZoom = clamp(Number((zoom * factor).toFixed(2)), MIN_ZOOM, MAX_ZOOM);
    const scale = nextZoom / zoom;
    updateView({
      zoom: nextZoom,
      panX: cx - (cx - panX) * scale,
      panY: cy - (cy - panY) * scale,
    });
  };

  const handleResetZoom = () => {
    updateView({ zoom: 1, panX: 0, panY: 0 });
  };

  const handleWheel = (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const { zoom, panX, panY } = viewRef.current;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextZoom = clamp(zoom * factor, MIN_ZOOM, MAX_ZOOM);
    const scale = nextZoom / zoom;
    updateView({
      zoom: nextZoom,
      panX: cx - (cx - panX) * scale,
      panY: cy - (cy - panY) * scale,
    });
  };

  const isPalmTouchRejected = () => Date.now() - lastPenTimeRef.current < 800;

  // Clean up any touch or active stroke if pointerup/pointercancel fires outside the canvas
  useEffect(() => {
    const onGlobalPointerEnd = (e) => {
      if (e.pointerType === 'touch') {
        activeTouchesRef.current.delete(e.pointerId);
        if (activeTouchesRef.current.size < 2) {
          pinchStartRef.current = null;
        }
      }
      if (isDrawingRef.current && activePointerIdRef.current === e.pointerId) {
        isDrawingRef.current = false;
        activePointerIdRef.current = null;
        lastPointRef.current = null;
        saveCanvas();
      }
    };
    window.addEventListener('pointerup', onGlobalPointerEnd);
    window.addEventListener('pointercancel', onGlobalPointerEnd);
    return () => {
      window.removeEventListener('pointerup', onGlobalPointerEnd);
      window.removeEventListener('pointercancel', onGlobalPointerEnd);
    };
  }, [saveCanvas]);

  const handlePointerDown = (e) => {
    const viewport = viewportRef.current;
    const canvas = canvasRef.current;
    if (!viewport || !canvas) return;

    // Apple Pencil / stylus ALWAYS takes priority over any resting palm or touch pointer
    if (e.pointerType === 'pen') {
      lastPenTimeRef.current = Date.now();
      pinchStartRef.current = null;
      activeTouchesRef.current.clear();
      // Force-reset any stuck touch pointer so the pen always registers immediately
      if (isDrawingRef.current && activePointerIdRef.current !== e.pointerId) {
        isDrawingRef.current = false;
        activePointerIdRef.current = null;
        lastPointRef.current = null;
      }
    } else if (e.pointerType === 'mouse') {
      pinchStartRef.current = null;
      activeTouchesRef.current.clear();
    }

    // Track touch pointers for 2-finger pinch-zoom & pan
    if (e.pointerType === 'touch') {
      // Never let a palm touch interrupt an active Apple Pencil stroke
      if (isDrawingRef.current && isPalmTouchRejected()) return;

      activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouchesRef.current.size >= 2) {
        isDrawingRef.current = false;
        activePointerIdRef.current = null;
        lastPointRef.current = null;
        const pts = Array.from(activeTouchesRef.current.values());
        pinchStartRef.current = {
          dist: getTouchDistance(pts[0], pts[1]),
          mid: getTouchMidpoint(pts[0], pts[1]),
          view: { ...viewRef.current },
        };
        return;
      }
      // Automatic palm rejection: ignore single touch shortly after pen contact
      if (isPalmTouchRejected()) return;
    }

    // Ignore secondary pointers landing mid-stroke
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) return;

    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore capture failures on synthetic events
    }
    pushHistory();
    isDrawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPointRef.current = {
      x: pt.x,
      y: pt.y,
      midX: pt.x,
      midY: pt.y,
      pressure: pt.pressure,
      pointerType: e.pointerType,
    };

    const ctx = canvas.getContext('2d');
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
    if (e.pointerType === 'pen') {
      lastPenTimeRef.current = Date.now();
    }

    if (e.pointerType === 'touch' && activeTouchesRef.current.has(e.pointerId)) {
      activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouchesRef.current.size >= 2 && pinchStartRef.current) {
        e.preventDefault();
        const viewport = viewportRef.current;
        const rect = viewport.getBoundingClientRect();
        const pts = Array.from(activeTouchesRef.current.values());
        const dist = getTouchDistance(pts[0], pts[1]);
        const mid = getTouchMidpoint(pts[0], pts[1]);
        const start = pinchStartRef.current;
        const nextZoom = clamp(start.view.zoom * (dist / (start.dist || 1)), MIN_ZOOM, MAX_ZOOM);
        const scale = nextZoom / start.view.zoom;
        const startLocalX = start.mid.x - rect.left;
        const startLocalY = start.mid.y - rect.top;
        const midLocalX = mid.x - rect.left;
        const midLocalY = mid.y - rect.top;
        updateView({
          zoom: nextZoom,
          panX: midLocalX - (startLocalX - start.view.panX) * scale,
          panY: midLocalY - (startLocalY - start.view.panY) * scale,
        });
        return;
      }
      if (isPalmTouchRejected()) return;
    }

    if (!isDrawingRef.current) return;
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    e.preventDefault();

    const ctx = canvas.getContext('2d');
    // Use coalesced high-frequency events (Apple Pencil 120–240Hz) when valid
    const rawCoalesced =
      typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
    const samples =
      rawCoalesced &&
      rawCoalesced.length > 0 &&
      rawCoalesced.every((s) => Number.isFinite(s.clientX) && Number.isFinite(s.clientY))
        ? rawCoalesced
        : [e];

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const sample of samples) {
      const prev = lastPointRef.current;
      if (!prev) break;
      const curr = getCanvasPoint(sample);
      const midX = (prev.x + curr.x) / 2;
      const midY = (prev.y + curr.y) / 2;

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
        const effectiveType = sample.pointerType || prev.pointerType || e.pointerType;
        const pressureFactor = effectiveType === 'pen' ? 0.65 + curr.pressure * 0.7 : 1;
        ctx.lineWidth = brushSize * pressureFactor;
        ctx.strokeStyle = color;
      }

      // Smooth quadratic Bézier curve through midpoints
      ctx.beginPath();
      ctx.moveTo(prev.midX ?? prev.x, prev.midY ?? prev.y);
      ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
      ctx.stroke();

      lastPointRef.current = {
        x: curr.x,
        y: curr.y,
        midX,
        midY,
        pressure: curr.pressure,
        pointerType: sample.pointerType || prev.pointerType,
      };
    }

    ctx.restore();
  };

  const handlePointerUp = (e) => {
    if (e?.pointerType === 'touch') {
      activeTouchesRef.current.delete(e.pointerId);
      if (activeTouchesRef.current.size < 2) {
        pinchStartRef.current = null;
      }
    }
    if (
      activePointerIdRef.current !== null &&
      e?.pointerId !== undefined &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    if (!isDrawingRef.current) return;

    // Finish the trailing segment to the final pointer position
    const canvas = canvasRef.current;
    const last = lastPointRef.current;
    if (canvas && last) {
      const ctx = canvas.getContext('2d');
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
        const pressureFactor = last.pointerType === 'pen' ? 0.65 + last.pressure * 0.7 : 1;
        ctx.lineWidth = brushSize * pressureFactor;
        ctx.strokeStyle = color;
      }
      ctx.beginPath();
      ctx.moveTo(last.midX ?? last.x, last.midY ?? last.y);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
      ctx.restore();
    }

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
    onChangeHasContentRef.current?.(false);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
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

        {/* Right Actions: Zoom + Canvas Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Zoom Controls */}
          <div className="flex items-center rounded-lg border border-slate-700 bg-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => handleZoomBy(0.8)}
              className="min-h-[36px] px-2 hover:bg-slate-700 text-slate-200"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              className="min-h-[36px] px-2 text-[11px] font-mono text-slate-200 hover:bg-slate-700 border-x border-slate-700 min-w-[46px]"
              title="Reset zoom to 100%"
            >
              {Math.round(view.zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => handleZoomBy(1.25)}
              className="min-h-[36px] px-2 hover:bg-slate-700 text-slate-200"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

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

      {/* Zoomable & Pannable Canvas Viewport */}
      <div
        ref={viewportRef}
        onWheel={handleWheel}
        className={`relative w-full ${heightClass} bg-[#060a13] overflow-hidden select-none touch-none`}
      >
        <div
          className="absolute inset-0 origin-top-left will-change-transform bg-[#0b101d]"
          style={{
            ...bgPatternStyle,
            transform: `translate3d(${view.panX}px, ${view.panY}px, 0) scale(${view.zoom})`,
          }}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
          />
        </div>
      </div>
    </div>
  );
}
