import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Eraser, PaintBucket, Paintbrush, Pencil, Trash2, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DrawPoint, DrawTool, StrokeCommand } from '../types';

export const CANVAS_W = 1000;
export const CANVAS_H = 660;

const PALETTE_COLORS = [
  '#1E1B2E', // Kohl Black
  '#FFFFFF', // Chalk White
  '#64748B', // Slate Grey
  '#D93829', // Sindoor Red
  '#DC2626', // Crimson
  '#EA580C', // Terracotta Orange
  '#F59E0B', // Marigold Shona
  '#FACC15', // Haldi Yellow
  '#84CC16', // Mango Leaf
  '#16A34A', // Paan Green
  '#0F766E', // Jamdani Teal
  '#0EA5E9', // Sky Blue
  '#2563EB', // Monsoon Blue
  '#6366F1', // Indigo
  '#9333EA', // Violet
  '#EC4899', // Alta Pink
  '#92400E', // Chai Brown
  '#FDBA74', // Peach
] as const;


interface GameCanvasProps {
  canDraw: boolean;
  strokes: StrokeCommand[];
  onEmitStroke: (stroke: StrokeCommand) => void;
  onUndo: () => void;
  onClear: () => void;
  /** Rendered on top of the sheet (word picking, round results, podium). */
  overlay?: ReactNode;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 0, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string,
): void {
  const x0 = Math.max(0, Math.min(CANVAS_W - 1, Math.round(startX)));
  const y0 = Math.max(0, Math.min(CANVAS_H - 1, Math.round(startY)));

  const imageData = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
  const data = imageData.data;
  const startIdx = (y0 * CANVAS_W + x0) * 4;
  const sr = data[startIdx] ?? 255;
  const sg = data[startIdx + 1] ?? 255;
  const sb = data[startIdx + 2] ?? 255;

  const [fr, fg, fb] = hexToRgb(fillHex);
  if (Math.abs(sr - fr) < 4 && Math.abs(sg - fg) < 4 && Math.abs(sb - fb) < 4) {
    return;
  }

  const tolerance = 34;
  const visited = new Uint8Array(CANVAS_W * CANVAS_H);
  const stack = new Int32Array(CANVAS_W * CANVAS_H);
  let top = 0;
  stack[top++] = y0 * CANVAS_W + x0;

  while (top > 0) {
    const pos = stack[--top];
    if (pos === undefined || visited[pos]) continue;
    visited[pos] = 1;

    const pIdx = pos * 4;
    const dr = Math.abs((data[pIdx] ?? 0) - sr);
    const dg = Math.abs((data[pIdx + 1] ?? 0) - sg);
    const db = Math.abs((data[pIdx + 2] ?? 0) - sb);

    if (dr > tolerance || dg > tolerance || db > tolerance) continue;

    data[pIdx] = fr;
    data[pIdx + 1] = fg;
    data[pIdx + 2] = fb;
    data[pIdx + 3] = 255;

    const px = pos % CANVAS_W;
    const py = (pos - px) / CANVAS_W;
    if (px > 0 && !visited[pos - 1]) stack[top++] = pos - 1;
    if (px < CANVAS_W - 1 && !visited[pos + 1]) stack[top++] = pos + 1;
    if (py > 0 && !visited[pos - CANVAS_W]) stack[top++] = pos - CANVAS_W;
    if (py < CANVAS_H - 1 && !visited[pos + CANVAS_W]) stack[top++] = pos + CANVAS_W;
  }

  ctx.putImageData(imageData, 0, 0);
}

function renderStroke(ctx: CanvasRenderingContext2D, stroke: StrokeCommand): void {
  if (stroke.points.length === 0) return;

  if (stroke.tool === 'fill') {
    const pt = stroke.points[0];
    if (pt) {
      floodFillCanvas(ctx, (pt.x / 1000) * CANVAS_W, (pt.y / 1000) * CANVAS_H, stroke.color);
    }
    return;
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke.tool === 'eraser' ? '#FFFFFF' : stroke.color;
  ctx.fillStyle = stroke.tool === 'eraser' ? '#FFFFFF' : stroke.color;
  ctx.lineWidth =
    stroke.tool === 'brush'
      ? Math.max(4, stroke.size * 1.35)
      : stroke.tool === 'eraser'
        ? Math.max(8, stroke.size * 1.7)
        : Math.max(2, stroke.size * 0.75);

  const pts = stroke.points.map((p) => ({
    x: (p.x / 1000) * CANVAS_W,
    y: (p.y / 1000) * CANVAS_H,
  }));

  if (pts.length === 1 && pts[0]) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  const first = pts[0];
  if (first) ctx.moveTo(first.x, first.y);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    if (prev && curr) {
      const midX = (prev.x + curr.x) / 2;
      const midY = (prev.y + curr.y) / 2;
      ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    }
  }
  const last = pts[pts.length - 1];
  if (last) ctx.lineTo(last.x, last.y);
  ctx.stroke();
  ctx.restore();
}

export function GameCanvas({
  canDraw,
  strokes,
  onEmitStroke,
  onUndo,
  onClear,
  overlay,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<DrawTool>('brush');
  const [color, setColor] = useState<string>('#1E1B2E');
  const [size, setSize] = useState<number>(7);

  const isDrawingRef = useRef(false);
  const activePointsRef = useRef<DrawPoint[]>([]);
  const lastFlushRef = useRef<number>(0);

  const redrawAll = useCallback((list: StrokeCommand[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    for (const s of list) {
      renderStroke(ctx, s);
    }
  }, []);

  useEffect(() => {
    redrawAll(strokes);
  }, [strokes, redrawAll]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): DrawPoint => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 500, y: 500 };
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 1000;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 1000;
    return {
      x: Math.round(Math.max(0, Math.min(1000, nx)) * 10) / 10,
      y: Math.round(Math.max(0, Math.min(1000, ny)) * 10) / 10,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    e.preventDefault();
    const pt = getNormalizedPoint(e);

    if (tool === 'fill') {
      const cmd: StrokeCommand = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tool: 'fill',
        color,
        size,
        points: [pt],
      };
      onEmitStroke(cmd);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    activePointsRef.current = [pt];
    lastFlushRef.current = performance.now();

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      renderStroke(ctx, {
        id: 'preview',
        tool,
        color,
        size,
        points: [pt],
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || !isDrawingRef.current) return;
    e.preventDefault();
    const pt = getNormalizedPoint(e);
    const pts = activePointsRef.current;
    const prev = pts[pts.length - 1];
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 1.8) {
      return;
    }

    pts.push(pt);

    // Draw local immediate segment
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (ctx && pts.length >= 2) {
      renderStroke(ctx, {
        id: 'preview',
        tool,
        color,
        size,
        points: pts.slice(-3),
      });
    }

    // Stream intermediate stroke chunk periodically during long continuous drags
    const now = performance.now();
    if (now - lastFlushRef.current > 360 && pts.length >= 6) {
      lastFlushRef.current = now;
      const chunk: StrokeCommand = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tool,
        color,
        size,
        points: [...pts],
      };
      onEmitStroke(chunk);
      activePointsRef.current = [pt];
    }
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const pts = activePointsRef.current;
    activePointsRef.current = [];
    if (pts.length > 0) {
      onEmitStroke({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tool,
        color,
        size,
        points: pts,
      });
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `aankibuki-sketch-${Date.now()}.png`;
    a.click();
  };

  const tools = [
    { id: 'pencil', label: 'Pencil', icon: Pencil },
    { id: 'brush', label: 'Brush', icon: Paintbrush },
    { id: 'fill', label: 'Fill', icon: PaintBucket },
    { id: 'eraser', label: 'Eraser', icon: Eraser },
  ] as const;

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
      <div className={`laalpaar relative min-w-0 flex-1 overflow-hidden ${overlay ? 'min-h-[340px] sm:min-h-0' : ''}`}>
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          aria-label="Drawing canvas"
          className={`block aspect-[1000/660] w-full touch-none select-none ${canDraw ? 'cursor-crosshair' : 'cursor-default'}`}
        />
        {!canDraw && !overlay && (
          <button
            type="button"
            onClick={handleDownloadPng}
            title="Save drawing as PNG"
            aria-label="Save drawing as PNG"
            className="absolute right-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-nil/85 px-3 py-1.5 text-xs font-bold text-white backdrop-blur hover:bg-nil"
          >
            <Download className="h-3.5 w-3.5 text-haldi" /> Save
          </button>
        )}
        {overlay}
      </div>

      {canDraw && (
        <div className="panel flex flex-wrap items-center gap-x-4 gap-y-3 p-3 lg:w-[140px] lg:flex-col lg:items-stretch lg:gap-3">
          <div className="grid grid-cols-4 gap-1.5 lg:grid-cols-2" role="group" aria-label="Tools">
            {tools.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTool(id)}
                aria-pressed={tool === id}
                title={label}
                className={`flex h-11 items-center justify-center rounded-xl transition ${
                  tool === id ? 'bg-[#2F6FD6] text-white shadow-md' : 'bg-surface2 text-ink ring-1 ring-line hover:ring-muted'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="sr-only">{label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1 lg:grid lg:grid-cols-4" role="group" aria-label="Colours">
            {PALETTE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setColor(c);
                  if (tool === 'eraser') setTool('brush');
                }}
                aria-label={`Colour ${c}`}
                aria-pressed={color === c && tool !== 'eraser'}
                className={`h-6 w-6 rounded-full ring-1 ring-black/20 transition ${
                  color === c && tool !== 'eraser' ? 'scale-125 ring-2 ring-ink' : 'hover:scale-110'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
            <label className="relative flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full ring-1 ring-line" title="Custom colour">
              <span className="absolute inset-0" style={{ background: 'conic-gradient(#FF5A5F,#FFC83D,#1FB35A,#2F6FD6,#9333EA,#FF5A5F)' }} />
              <input
                type="color"
                value={color}
                onChange={(e) => {
                  setColor(e.target.value);
                  if (tool === 'eraser') setTool('brush');
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                aria-label="Custom colour"
              />
            </label>
          </div>

          <label className="flex min-w-[110px] flex-1 items-center gap-2 lg:flex-none">
            <span className="sr-only">Brush size</span>
            <span className="block h-2 w-2 rounded-full bg-ink" />
            <input type="range" min={3} max={38} value={size} onChange={(e) => setSize(Number(e.target.value))} className="h-2 min-w-0 flex-1 accent-[#2F6FD6]" />
            <span className="block h-4 w-4 rounded-full bg-ink" />
          </label>

          <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-3">
            <button type="button" onClick={onUndo} className="flex h-10 items-center justify-center rounded-xl bg-surface2 ring-1 ring-line hover:ring-muted" aria-label="Undo last stroke" title="Undo">
              <Undo2 className="h-4 w-4" />
            </button>
            <button type="button" onClick={onClear} className="flex h-10 items-center justify-center rounded-xl bg-surface2 text-alta ring-1 ring-line hover:ring-alta" aria-label="Clear canvas" title="Clear">
              <Trash2 className="h-4 w-4" />
            </button>
            <button type="button" onClick={handleDownloadPng} className="flex h-10 items-center justify-center rounded-xl bg-surface2 ring-1 ring-line hover:ring-muted" aria-label="Download PNG" title="Save">
              <Download className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
