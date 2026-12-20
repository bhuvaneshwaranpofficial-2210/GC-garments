import React, { useEffect, useRef, useState } from 'react';
import { PenTool, Eraser, Trash2, Undo2, Plus, X, FileText } from 'lucide-react';

export interface GarmentDrawingPanel {
  id: string;
  garmentType: 'Blouse' | 'Top';
  label: string;
  dataUrl: string;
}

interface SingleDrawingPadProps {
  panel: GarmentDrawingPanel;
  onUpdateDataUrl: (id: string, dataUrl: string) => void;
  onUpdateLabel: (id: string, label: string) => void;
  onRemove: (id: string) => void;
}

const SingleDrawingPad: React.FC<SingleDrawingPadProps> = ({
  panel,
  onUpdateDataUrl,
  onUpdateLabel,
  onRemove,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<string[]>([]);

  const [penColor, setPenColor] = useState<'#111111' | '#1d4ed8' | '#b91c1c'>('#111111');
  const [lineWidth, setLineWidth] = useState<number>(2.5);
  const [isEraser, setIsEraser] = useState(false);
  const [hasStrokes, setHasStrokes] = useState(false);

  const initWhiteCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  useEffect(() => {
    initWhiteCanvas();
  }, []);

  const clearCanvas = () => {
    initWhiteCanvas();
    historyRef.current = [];
    setHasStrokes(false);
    onUpdateDataUrl(panel.id, '');
  };

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    historyRef.current.push(canvas.toDataURL('image/png'));
    if (historyRef.current.length > 25) historyRef.current.shift();

    isDrawingRef.current = true;
    const pt = getCoords(e);
    lastPointRef.current = pt;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (isEraser ? 16 : lineWidth) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isEraser ? '#ffffff' : penColor;
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = isEraser ? '#ffffff' : penColor;
    ctx.lineWidth = isEraser
      ? 20
      : Math.max(1.5, lineWidth * (e.pressure && e.pressure > 0 ? 0.6 + e.pressure : 1));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    setHasStrokes(true);
    onUpdateDataUrl(panel.id, canvas.toDataURL('image/png'));
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || historyRef.current.length === 0) return;
    const prevUrl = historyRef.current.pop()!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      const stillHas = historyRef.current.length > 0;
      setHasStrokes(stillHas);
      onUpdateDataUrl(panel.id, stillHas ? canvas.toDataURL('image/png') : '');
    };
    img.src = prevUrl;
  };

  return (
    <div className="bg-[#FAF8F4] rounded-xl border-2 border-[#E5DEC9] p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
              panel.garmentType === 'Blouse'
                ? 'bg-red-100 text-red-700'
                : 'bg-blue-100 text-blue-700'
            }`}
          >
            {panel.garmentType}
          </span>
          <input
            type="text"
            value={panel.label}
            onChange={(e) => onUpdateLabel(panel.id, e.target.value)}
            className="px-2 py-1 rounded-lg border border-[#E5DEC9] bg-white text-xs font-black text-[#121212] w-36 focus:outline-none focus:border-[#C5A059]"
            placeholder="e.g. Blouse 01"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { color: '#111111', title: 'Black' },
              { color: '#1d4ed8', title: 'Blue' },
              { color: '#b91c1c', title: 'Red' },
            ] as const
          ).map((c) => (
            <button
              key={c.color}
              type="button"
              title={c.title}
              onClick={() => {
                setPenColor(c.color);
                setIsEraser(false);
              }}
              className={`w-6 h-6 rounded-full border-2 transition-transform ${
                !isEraser && penColor === c.color
                  ? 'border-[#C5A059] scale-110 ring-2 ring-[#C5A059]/40'
                  : 'border-white shadow'
              }`}
              style={{ backgroundColor: c.color }}
            />
          ))}

          <div className="flex items-center bg-white rounded-lg border border-[#E5DEC9] p-0.5 ml-1">
            {[
              { label: 'S', w: 2 },
              { label: 'M', w: 3.5 },
              { label: 'L', w: 5.5 },
            ].map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setLineWidth(s.w);
                  setIsEraser(false);
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-black transition-all ${
                  !isEraser && lineWidth === s.w
                    ? 'bg-[#121212] text-[#C5A059]'
                    : 'text-[#6B645A] hover:text-[#121212]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsEraser((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-all ${
              isEraser
                ? 'bg-[#121212] text-[#C5A059] border-[#121212]'
                : 'bg-white text-[#121212] border-[#E5DEC9] hover:border-[#121212]'
            }`}
          >
            <Eraser size={12} /> Eraser
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={!hasStrokes}
            className="px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 bg-white text-[#121212] border border-[#E5DEC9] hover:border-[#121212] disabled:opacity-40"
          >
            <Undo2 size={12} />
          </button>

          <button
            type="button"
            onClick={clearCanvas}
            className="px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 bg-white text-red-600 border border-red-200 hover:bg-red-50"
            title="Clear drawing"
          >
            <Trash2 size={12} />
          </button>

          <button
            type="button"
            onClick={() => onRemove(panel.id)}
            className="px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 bg-red-600 text-white hover:bg-red-700"
            title="Remove panel"
          >
            <X size={12} />
          </button>
        </div>
      </div>

      <div className="relative rounded-lg border-2 border-dashed border-[#D8CBB0] bg-white overflow-hidden">
        <canvas
          ref={canvasRef}
          width={900}
          height={420}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: 'none' }}
          className="w-full h-[220px] sm:h-[260px] cursor-crosshair block bg-white"
        />
        {!hasStrokes && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="text-xs font-semibold text-[#C5B9A5]">
              Draw neck / sleeve / design for {panel.label} with stylus pen...
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

interface PenNotesCanvasProps {
  textNotes: string;
  onChangeTextNotes: (notes: string) => void;
  drawingPanels: GarmentDrawingPanel[];
  onChangeDrawingPanels: React.Dispatch<React.SetStateAction<GarmentDrawingPanel[]>>;
}

export const PenNotesCanvas: React.FC<PenNotesCanvasProps> = ({
  textNotes,
  onChangeTextNotes,
  drawingPanels,
  onChangeDrawingPanels,
}) => {
  const addDrawingPanel = (garmentType: 'Blouse' | 'Top') => {
    const existingCount = drawingPanels.filter((p) => p.garmentType === garmentType).length;
    const nextNum = String(existingCount + 1).padStart(2, '0');
    const newPanel: GarmentDrawingPanel = {
      id: `${garmentType.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      garmentType,
      label: `${garmentType} ${nextNum}`,
      dataUrl: '',
    };
    onChangeDrawingPanels((prev) => [...prev, newPanel]);
  };

  const handleUpdateDataUrl = (id: string, dataUrl: string) => {
    onChangeDrawingPanels((prev) =>
      prev.map((p) => (p.id === id ? { ...p, dataUrl } : p))
    );
  };

  const handleUpdateLabel = (id: string, label: string) => {
    onChangeDrawingPanels((prev) =>
      prev.map((p) => (p.id === id ? { ...p, label } : p))
    );
  };

  const handleRemove = (id: string) => {
    onChangeDrawingPanels((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="bg-white rounded-[14px] border-2 border-[#EFE8D8] p-5 space-y-5">
      {/* 1. Large Stylus Handwriting-to-Text Notes Box */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-[#121212] flex items-center gap-1.5">
              <FileText size={15} className="text-[#C5A059]" /> Stylus Write-to-Text Notes (Lenovo Tab Pen)
            </h3>
            <p className="text-[11px] text-[#7A7165]">
              Write directly with your Lenovo Tab stylus pen to auto-convert to text, or type tailoring instructions. Prints on Fold 2.
            </p>
          </div>
          {textNotes.trim() && (
            <button
              type="button"
              onClick={() => onChangeTextNotes('')}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 flex items-center gap-1"
            >
              <Trash2 size={12} /> Clear Notes
            </button>
          )}
        </div>

        <textarea
          value={textNotes}
          onChange={(e) => onChangeTextNotes(e.target.value)}
          rows={5}
          inputMode="text"
          autoComplete="off"
          spellCheck={true}
          placeholder="Write with Lenovo Tab Pen (handwriting-to-text) or type tailoring / cutting notes here..."
          className="w-full min-h-[150px] p-4 rounded-xl border-2 border-[#E5DEC9] bg-[#FAF8F4] focus:bg-white focus:border-[#C5A059] focus:outline-none text-base sm:text-lg leading-relaxed font-medium text-[#121212] placeholder:text-[#B8AE9E] resize-y"
        />
      </div>

      {/* 2. Dynamic On-Demand Drawing Panels (Blouse & Top ONLY) */}
      <div className="pt-3 border-t border-[#EFE8D8] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-[#121212] flex items-center gap-1.5">
              <PenTool size={15} className="text-[#C5A059]" /> Garment Design Drawing Panels (Blouse &amp; Top)
            </h3>
            <p className="text-[11px] text-[#7A7165]">
              Add a drawing panel only when needed (e.g., Blouse 01, Blouse 02, Top 01). Drawn sketches print directly on the 3-Fold printout.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => addDrawingPanel('Blouse')}
              className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-black hover:bg-red-700 transition-all flex items-center gap-1.5 shadow-sm"
            >
              <Plus size={14} /> Add Blouse Drawing
            </button>
            <button
              type="button"
              onClick={() => addDrawingPanel('Top')}
              className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-black hover:bg-blue-700 transition-all flex items-center gap-1.5 shadow-sm"
            >
              <Plus size={14} /> Add Top Drawing
            </button>
          </div>
        </div>

        {drawingPanels.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
            {drawingPanels.map((panel) => (
              <SingleDrawingPad
                key={panel.id}
                panel={panel}
                onUpdateDataUrl={handleUpdateDataUrl}
                onUpdateLabel={handleUpdateLabel}
                onRemove={handleRemove}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
