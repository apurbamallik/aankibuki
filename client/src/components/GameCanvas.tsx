import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Eraser, PaintBucket, Paintbrush, Pencil, Trash2, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DrawPoint, DrawTool, StrokeCommand } from '../types';
import { useGamePreferences } from '../utils/gameSettings';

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

function getPaintCursor(tool: DrawTool): string {
  if (tool === 'pencil') {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><path d="m3 32 5-11L25 4l8 8-17 17z" fill="#ffc83d" stroke="#14213d" stroke-width="2" stroke-linejoin="round"/><path d="m8 21 8 8" stroke="#fff7df" stroke-width="2"/><path d="m3 32 5-11 8 8z" fill="#f2c99a" stroke="#14213d" stroke-width="2" stroke-linejoin="round"/><path d="m3 32 4-2-2-2z" fill="#14213d"/><path d="m23 6 7 7" stroke="#fff3d6" stroke-width="2"/></svg>';
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 3 32, crosshair`;
  }
  if (tool === 'brush') {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><path d="m4 31 4-10L23 5q2-2 4 0l4 4q2 2 0 4L14 29z" fill="#c98c52" stroke="#14213d" stroke-width="2" stroke-linejoin="round"/><path d="m4 31 4-10 9 8z" fill="#f4e6cb" stroke="#14213d" stroke-width="2" stroke-linejoin="round"/><path d="m8 21 9 8" stroke="#2f6fd6" stroke-width="2"/><path d="m24 7 5 5" stroke="#fff" stroke-width="2"/></svg>';
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 4 31, crosshair`;
  }
  if (tool === 'fill') {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><path d="m4 31 4-8 3 5z" fill="#2f6fd6" stroke="#14213d" stroke-width="1.8" stroke-linejoin="round"/><path d="m8 22 9-15q1-2 3-1l8 5q2 1 1 3l-9 14q-1 2-3 1l-8-5q-2-1-1-2Z" fill="#ffc83d" stroke="#14213d" stroke-width="2" stroke-linejoin="round"/><path d="m14 12 10 6" stroke="#fff3d6" stroke-width="2"/><path d="M28 19q5 5 0 9-5-4 0-9Z" fill="#2f6fd6" stroke="#14213d" stroke-width="1.4"/></svg>';
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 4 31, crosshair`;
  }
  if (tool === 'eraser') {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="m5 21 14-14q2-2 4 0l5 5q2 2 0 4L14 30q-2 2-4 0l-5-5q-2-2 0-4Z" fill="#ff8fb1" stroke="#14213d" stroke-width="2" stroke-linejoin="round"/><path d="m10 26 11-11" stroke="#fff" stroke-width="2"/></svg>';
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 16 18, crosshair`;
  }
  return 'crosshair';
}

interface GameCanvasProps {
  canDraw: boolean;
  strokes: StrokeCommand[];
  onEmitStroke: (stroke: StrokeCommand) => void;
  onUndo: () => void;
  onClear: () => void;
  /** Rendered on top of the sheet (word picking, round results, podium). */
  overlay?: ReactNode;
  /** Optional reaction buttons positioned inside top-right corner of board. */
  topRightSlot?: ReactNode;
  boardMessages?: ReactNode;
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
  topRightSlot,
  boardMessages,
}: GameCanvasProps) {
  const [prefs] = useGamePreferences();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderedStrokesRef = useRef<StrokeCommand[] | null>(null);
  const [tool, setTool] = useState<DrawTool>('brush');
  const [color, setColor] = useState<string>('#1E1B2E');
  const [size, setSize] = useState<number>(7);
  const drawingCursorRef = useRef<HTMLDivElement | null>(null);
  const sizePreviewTimerRef = useRef<number | null>(null);
  const pointerPositionRef = useRef<{ clientX: number; clientY: number; pointerType: string } | null>(null);
  const canvasRectRef = useRef<{ left: number; top: number; width: number; height: number; frameLeft: number; frameTop: number } | null>(null);
  const cursorFrameRef = useRef<number | null>(null);
  const lastNonEraserToolRef = useRef<DrawTool>('brush');
  const strokeSizeRef = useRef<number>(7);

  const isDrawingRef = useRef(false);
  const activePointsRef = useRef<DrawPoint[]>([]);
  const lastFlushRef = useRef<number>(0);
  const strokeGroupRef = useRef('');
  const requestUndo = useCallback(() => {
    if (!isDrawingRef.current) onUndo();
  }, [onUndo]);

  const requestClear = useCallback(() => {
    if (!isDrawingRef.current) onClear();
  }, [onClear]);

  const chooseTool = useCallback((nextTool: DrawTool) => {
    if (nextTool !== 'eraser') {
      lastNonEraserToolRef.current = nextTool;
    }
    setTool(nextTool);
  }, []);

  const showSizePreview = () => {
    const cursor = drawingCursorRef.current;
    if (!cursor) return;
    cursor.dataset.sizePreview = 'true';
    if (sizePreviewTimerRef.current !== null) window.clearTimeout(sizePreviewTimerRef.current);
    sizePreviewTimerRef.current = window.setTimeout(() => {
      cursor.removeAttribute('data-size-preview');
      sizePreviewTimerRef.current = null;
    }, 900);
  };

  const syncDrawingCursor = useCallback(() => {
    const cursor = drawingCursorRef.current;
    const pointer = pointerPositionRef.current;
    if (!cursor || !canDraw || !pointer || pointer.pointerType === 'touch') {
      if (cursor) cursor.style.visibility = 'hidden';
      return;
    }
    if (cursorFrameRef.current !== null) return;
    cursorFrameRef.current = window.requestAnimationFrame(() => {
      cursorFrameRef.current = null;
      const activeCursor = drawingCursorRef.current;
      const activePointer = pointerPositionRef.current;
      const rect = canvasRectRef.current;
      if (!activeCursor || !canDraw || !activePointer || !rect || activePointer.pointerType === 'touch') {
        if (activeCursor) activeCursor.style.visibility = 'hidden';
        return;
      }
      activeCursor.style.transform = `translate3d(${activePointer.clientX - rect.frameLeft}px, ${activePointer.clientY - rect.frameTop}px, 0)`;
      const strokeScale = tool === 'brush' ? 1.35 : tool === 'eraser' ? 1.7 : 0.75;
      const logicalStrokeSize = tool === 'brush' ? Math.max(4, size * strokeScale)
        : tool === 'eraser' ? Math.max(8, size * strokeScale)
          : Math.max(2, size * strokeScale);
      activeCursor.style.setProperty('--draw-cursor-size', `${Math.max(6, logicalStrokeSize * rect.width / CANVAS_W)}px`);
      activeCursor.style.visibility = 'visible';
    });
  }, [canDraw, size, tool]);

  const refreshCanvasRect = useCallback(() => {
    const canvas = canvasRef.current;
    const frame = canvas?.parentElement;
    if (!canvas || !frame) return;
    const rect = canvas.getBoundingClientRect();
    const frameRect = frame.getBoundingClientRect();
    canvasRectRef.current = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      frameLeft: frameRect.left,
      frameTop: frameRect.top,
    };
    syncDrawingCursor();
  }, [syncDrawingCursor]);

  const trackDrawingCursor = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointerPositionRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      pointerType: e.pointerType,
    };
    if (!canvasRectRef.current) refreshCanvasRect();
    else syncDrawingCursor();
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLCanvasElement>) => {
    refreshCanvasRect();
    trackDrawingCursor(e);
  };

  const hideDrawingCursor = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Pointer capture can fire pointerleave during a continuous mouse stroke.
    // Keep the tool cursor visible until that stroke is released.
    if (isDrawingRef.current && pointerPositionRef.current?.pointerType !== 'touch') return;
    const rect = canvasRef.current?.getBoundingClientRect();
    const pointerStillInside = rect
      && e.pointerType !== 'touch'
      && e.clientX >= rect.left && e.clientX <= rect.right
      && e.clientY >= rect.top && e.clientY <= rect.bottom;
    if (pointerStillInside) {
      trackDrawingCursor(e);
      return;
    }
    pointerPositionRef.current = null;
    if (drawingCursorRef.current) drawingCursorRef.current.style.visibility = 'hidden';
  };

  useEffect(() => {
    syncDrawingCursor();
  }, [syncDrawingCursor, tool, color]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    refreshCanvasRect();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refreshCanvasRect);
    observer?.observe(canvas);
    window.addEventListener('resize', refreshCanvasRect);
    window.addEventListener('scroll', refreshCanvasRect, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', refreshCanvasRect);
      window.removeEventListener('scroll', refreshCanvasRect, true);
      if (cursorFrameRef.current !== null) window.cancelAnimationFrame(cursorFrameRef.current);
    };
  }, [refreshCanvasRect]);

  useEffect(() => {
    if (!canDraw) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const key = e.key.toUpperCase();
      if (key === prefs.hotkeys.pencil.toUpperCase()) {
        chooseTool('pencil');
      } else if (key === prefs.hotkeys.brush.toUpperCase()) {
        chooseTool('brush');
      } else if (key === prefs.hotkeys.fill.toUpperCase()) {
        chooseTool('fill');
      } else if (key === prefs.hotkeys.undo.toUpperCase()) {
        requestUndo();
      } else if (key === prefs.hotkeys.clear.toUpperCase()) {
        requestClear();
      } else if (key === prefs.hotkeys.swap.toUpperCase()) {
        setTool((cur) => (cur === 'eraser' ? lastNonEraserToolRef.current : 'eraser'));
      } else {
        return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canDraw, prefs.hotkeys, chooseTool, requestUndo, requestClear]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canDraw) return;
    const onWheel = (e: WheelEvent) => {
      if (tool === 'fill' || e.deltaY === 0) return;
      e.preventDefault();
      setSize((current) => Math.max(3, Math.min(38, current + (e.deltaY < 0 ? 2 : -2))));
      showSizePreview();
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [canDraw, tool]);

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
    const previous = renderedStrokesRef.current;
    if (!previous) {
      redrawAll(strokes);
      renderedStrokesRef.current = strokes;
      return;
    }
    // The server's drawing history only appends, removes the tail group, or
    // clears the board, so checking the endpoints is enough and stays O(1).
    const isAppendOnly = previous.length <= strokes.length
      && (previous.length === 0
        || (previous[0]?.id === strokes[0]?.id
          && previous[previous.length - 1]?.id === strokes[previous.length - 1]?.id));
    if (isAppendOnly) {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        for (let index = previous.length; index < strokes.length; index += 1) {
          const stroke = strokes[index];
          if (stroke) renderStroke(ctx, stroke);
        }
      }
    } else {
      // Undo, clear, and round changes need a full replay. Normal incoming
      // strokes are painted incrementally so history size does not add lag.
      redrawAll(strokes);
    }
    renderedStrokesRef.current = strokes;
  }, [strokes, redrawAll]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): DrawPoint => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 500, y: 500 };
    const rect = canvasRectRef.current ?? canvas.getBoundingClientRect();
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
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const cmd: StrokeCommand = {
        id,
        groupId: id,
        tool: 'fill',
        color,
        size,
        points: [pt],
      };
      onEmitStroke(cmd);
      return;
    }

    const effectiveSize =
      prefs.pressureSensitivity && e.pointerType !== 'mouse' && e.pressure > 0 && e.pressure < 1
        ? Math.max(2, Math.min(44, Math.round(size * (0.55 + e.pressure * 0.9))))
        : size;
    strokeSizeRef.current = effectiveSize;
    strokeGroupRef.current = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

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
        size: effectiveSize,
        points: [pt],
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    trackDrawingCursor(e);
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
        size: strokeSizeRef.current,
        points: pts.slice(-3),
      });
    }

    // Stream intermediate stroke chunk periodically during long continuous drags
    const now = performance.now();
    if (now - lastFlushRef.current > 80 && pts.length >= 4) {
      lastFlushRef.current = now;
      const chunk: StrokeCommand = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        groupId: strokeGroupRef.current,
        tool,
        color,
        size: strokeSizeRef.current,
        points: [...pts],
      };
      onEmitStroke(chunk);
      activePointsRef.current = [pt];
    }
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const rect = canvasRectRef.current;
    const pointerIsInside = rect
      && e.clientX >= rect.left && e.clientX <= rect.left + rect.width
      && e.clientY >= rect.top && e.clientY <= rect.top + rect.height;
    if (pointerIsInside) trackDrawingCursor(e);
    else hideDrawingCursor(e);
    const pts = activePointsRef.current;
    activePointsRef.current = [];
    if (pts.length > 0) {
      onEmitStroke({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        groupId: strokeGroupRef.current,
        tool,
        color,
        size: strokeSizeRef.current,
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
    <div className="flex flex-col gap-2">
      <div className={`drawing-board-frame relative min-w-0 w-full overflow-hidden rounded-2xl border-2 border-[#14213D]/25 bg-white shadow-sm dark:border-line ${overlay ? 'md:min-h-[380px]' : ''}`}>
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={hideDrawingCursor}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          aria-label="Drawing canvas"
          className={`block h-[50dvh] w-full touch-none select-none md:aspect-[1000/660] md:h-auto ${canDraw ? 'drawing-canvas-drawable' : 'cursor-default'}`}
          style={canDraw ? { cursor: getPaintCursor(tool) } : undefined}
        />
        {canDraw && (
          <div
            ref={drawingCursorRef}
            className="drawing-tool-cursor"
            data-tool={tool}
            aria-hidden="true"
          >
            <span className="drawing-tool-cursor__dot" style={{ backgroundColor: tool === 'eraser' ? 'transparent' : `${color}44`, borderColor: color }} />
          </div>
        )}
        {!overlay && topRightSlot && (
          <div className="absolute right-2 top-2 z-10 flex items-center gap-1.5">
            {topRightSlot}
          </div>
        )}
        {!overlay && boardMessages && (
          <div className="pointer-events-none absolute bottom-2 right-2 z-10 hidden max-w-[70%] flex-col items-end gap-1 sm:hidden" aria-hidden="true">
            {boardMessages}
          </div>
        )}
        {!canDraw && !overlay && (
          <button
            type="button"
            onClick={handleDownloadPng}
            title="Save drawing as PNG"
            aria-label="Save drawing as PNG"
            className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-nil/80 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur hover:bg-nil"
          >
            <Download className="h-3 w-3 text-haldi" /> Save
          </button>
        )}
        {overlay}
      </div>

      {/* Bottom Drawing Controls Toolbar (ergonomically below canvas near hand/thumb on desktop & mobile) */}
      {canDraw && (
        <div className="drawing-toolbar panel flex flex-col gap-2 p-2 sm:p-2.5">
          {/* Palette strip */}
          <div className="scroll-thin flex flex-nowrap items-center gap-1 overflow-x-auto px-1 py-1 xl:flex-wrap xl:justify-center" role="group" aria-label="Colours">
            {PALETTE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setColor(c);
                  if (tool === 'eraser') chooseTool('brush');
                }}
                aria-label={`Colour ${c}`}
                aria-pressed={color === c && tool !== 'eraser'}
                className={`h-8 w-8 shrink-0 rounded-md ring-1 ring-black/20 transition sm:h-7 sm:w-7 ${
                  color === c && tool !== 'eraser' ? 'scale-110 ring-2 ring-[#14213D] dark:ring-haldi' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
            <label className="relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md ring-1 ring-line sm:h-7 sm:w-7" title="Custom colour">
              <span className="absolute inset-0" style={{ background: 'conic-gradient(#FF5A5F,#FFC83D,#1FB35A,#2F6FD6,#9333EA,#FF5A5F)' }} />
              <input
                type="color"
                value={color}
                onChange={(e) => {
                  setColor(e.target.value);
                  if (tool === 'eraser') chooseTool('brush');
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                aria-label="Custom colour"
              />
            </label>
          </div>

          {/* Tools + Brush Size + Undo / Clear */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1" role="group" aria-label="Tools">
              {tools.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => chooseTool(id)}
                  aria-pressed={tool === id}
                  title={label}
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition sm:h-9 sm:w-9 ${
                    tool === id ? 'bg-[#2F6FD6] text-white shadow-sm' : 'bg-surface2 text-ink ring-1 ring-line hover:ring-muted'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="sr-only">{label}</span>
                </button>
              ))}
            </div>

            <label title="Adjust size or scroll over the canvas" className="order-last flex min-w-[150px] basis-full items-center gap-2 px-1 py-1 sm:order-none sm:max-w-[220px] sm:flex-1 sm:basis-auto">
              <span className="sr-only">Brush size</span>
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-surface"
                title={`${tool === 'eraser' ? 'Eraser' : 'Pen'} size ${size}px`}
                aria-label={`${tool === 'eraser' ? 'Eraser' : 'Pen'} size preview, ${size} pixels`}
              >
                <span
                  className="block shrink-0 rounded-full transition-[width,height,background-color] duration-100"
                  style={{
                    width: `${size}px`,
                    height: `${size}px`,
                    backgroundColor: tool === 'eraser' ? '#FFFFFF' : color,
                    border: tool === 'eraser' ? '1px solid #64748B' : '1px solid rgb(20 33 61 / 0.35)',
                  }}
                />
              </span>
              <input
                type="range"
                min={3}
                max={38}
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
                aria-valuetext={`${size} pixels`}
                className="h-2 min-w-0 flex-1 cursor-pointer accent-[#2F6FD6]"
              />
              <span className="w-6 shrink-0 text-right text-xs font-bold tabular-nums text-muted">{size}</span>
            </label>

            <div className="flex items-center gap-1">
              <button type="button" onClick={requestUndo} className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface2 ring-1 ring-line hover:ring-muted sm:h-9 sm:w-9" aria-label="Undo last stroke" title={`Undo (${prefs.hotkeys.undo})`}>
                <Undo2 className="h-4 w-4" />
              </button>
              <button type="button" onClick={requestClear} className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface2 text-alta ring-1 ring-line hover:ring-alta sm:h-9 sm:w-9" aria-label="Clear canvas" title={`Clear (${prefs.hotkeys.clear})`}>
                <Trash2 className="h-4 w-4" />
              </button>
              <button type="button" onClick={handleDownloadPng} className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface2 ring-1 ring-line hover:ring-muted sm:h-9 sm:w-9" aria-label="Download PNG" title="Save">
                <Download className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
