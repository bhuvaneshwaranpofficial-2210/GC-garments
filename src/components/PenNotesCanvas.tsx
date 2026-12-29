import React, { useEffect, useRef, useState } from 'react';
import { PenTool, Eraser, Trash2, Undo2, FileText } from 'lucide-react';

export interface GarmentDrawingPanel {
  id: string;
  garmentType: 'Blouse' | 'Top';
  label: string;
  dataUrl: string;
}

interface PenNotesCanvasProps {
  section?: 'BLOUSE' | 'CHUDIDAR';
  textNotes: string;
  onChangeTextNotes: (notes: string) => void;
  fold3Notes: string;
  onChangeFold3Notes: (notes: string) => void;
  drawingPanels: GarmentDrawingPanel[];
  onChangeDrawingPanels: React.Dispatch<React.SetStateAction<GarmentDrawingPanel[]>>;
}

const FOLD2_PANEL_ID = 'fold2-unified-sketch';

export const PenNotesCanvas: React.FC<PenNotesCanvasProps> = ({
  section = 'BLOUSE',
  textNotes,
  onChangeTextNotes,
  fold3Notes,
  onChangeFold3Notes,
  drawingPanels,
  onChangeDrawingPanels,
}) => {
  const [activeTool, setActiveTool] = useState<'TEXT' | 'DRAW'>('TEXT');
  const [penColor, setPenColor] = useState<'#111111' | '#1d4ed8' | '#b91c1c'>('#111111');
  const [lineWidth, setLineWidth] = useState<number>(3);
  const [isEraser, setIsEraser] = useState(false);
  const [hasStrokes, setHasStrokes] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<string[]>([]);
  const lastSyncedDataUrlRef = useRef<string>('');

  const existingFold2Panel = drawingPanels.find((p) => p.id === FOLD2_PANEL_ID) || drawingPanels[0];

  const isKurthiPad = section === 'CHUDIDAR';
  const canvasWidth = isKurthiPad ? 970 : 1552;
  const canvasHeight = isKurthiPad ? 900 : 544;

  // Hydrate existing sketch ONLY when loaded externally (e.g. remount or section resize), never wiping live strokes
  useEffect(() => {
    const incomingUrl = existingFold2Panel?.dataUrl || '';
    if (incomingUrl && incomingUrl === lastSyncedDataUrlRef.current && canvasRef.current?.width === canvasWidth) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (incomingUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setHasStrokes(true);
      };
      img.src = incomingUrl;
    } else {
      setHasStrokes(false);
    }
  }, [existingFold2Panel?.id, section]);

  // Clear canvas if parent reset drawingPanels to empty
  useEffect(() => {
    if (drawingPanels.length === 0 && hasStrokes) {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      historyRef.current = [];
      setHasStrokes(false);
    }
  }, [drawingPanels.length]);

  const syncSketchToParent = (dataUrl: string) => {
    lastSyncedDataUrlRef.current = dataUrl;
    onChangeDrawingPanels((prev) => {
      if (!dataUrl) {
        return prev.filter((p) => p.id !== FOLD2_PANEL_ID);
      }
      const exists = prev.some((p) => p.id === FOLD2_PANEL_ID);
      if (exists) {
        return prev.map((p) => (p.id === FOLD2_PANEL_ID ? { ...p, dataUrl } : p));
      }
      return [
        {
          id: FOLD2_PANEL_ID,
          garmentType: 'Blouse',
          label: 'Fold 2 Sketch',
          dataUrl,
        },
        ...prev,
      ];
    });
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
    if (activeTool !== 'DRAW') return;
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
    ctx.save();
    ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (isEraser ? 18 : lineWidth) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isEraser ? 'rgba(0,0,0,1)' : penColor;
    ctx.fill();
    ctx.restore();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current || activeTool !== 'DRAW') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCoords(e);
    ctx.save();
    ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = isEraser ? 'rgba(0,0,0,1)' : penColor;
    ctx.lineWidth = isEraser
      ? 22
      : Math.max(1.8, lineWidth * (e.pressure && e.pressure > 0 ? 0.65 + e.pressure : 1));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    setHasStrokes(true);
    syncSketchToParent(canvas.toDataURL('image/png'));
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
      syncSketchToParent(stillHas ? canvas.toDataURL('image/png') : '');
    };
    img.src = prevUrl;
  };

  const clearDrawing = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [];
    setHasStrokes(false);
    syncSketchToParent('');
  };

  const clearAllFold2 = () => {
    onChangeTextNotes('');
    clearDrawing();
  };

  return (
    <div className="bg-white rounded-[14px] border-2 border-[#EFE8D8] p-5 space-y-5">
      {/* 1. Unified Third Fold Pad (Exact Fold 3 Size: 194mm x 68mm — Text + Drawing in the SAME field) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-[#121212] flex items-center gap-1.5">
              {activeTool === 'TEXT' ? (
                <FileText size={15} className="text-[#C5A059]" />
              ) : (
                <PenTool size={15} className="text-[#C5A059]" />
              )}
              <span>
                {isKurthiPad
                  ? 'Fold 2 Right — Kurthi Notes & Drawing Pad (1:1 Box Size)'
                  : 'Third Fold — Blouse Notes & Drawing Pad (1:1 Fold 3 Size)'}
              </span>
            </h3>
            <p className="text-[11px] text-[#7A7165]">
              {isKurthiPad
                ? 'Exact Fold 2 Right box proportion (97mm × 90mm) — both your text notes and sketches print 1:1 on Fold 2 Right.'
                : 'Exact Third Fold proportion (194mm × 68mm) — both your text notes and sketches print 1:1 on Fold 3.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 1-Tap Text / Draw Mode Toggle */}
            <div className="inline-flex rounded-xl border-2 border-[#D6B66B] bg-[#FFFDF7] p-0.5 text-xs font-black">
              <button
                type="button"
                onClick={() => {
                  setActiveTool('TEXT');
                  setTimeout(() => textareaRef.current?.focus(), 0);
                }}
                className={`px-4 py-2 rounded-[9px] inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeTool === 'TEXT'
                    ? 'bg-[#080808] text-[#D6B66B] shadow-xs'
                    : 'text-[#4A3E2D] hover:text-[#080808]'
                }`}
              >
                <FileText size={14} />
                <span>Write Text</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTool('DRAW')}
                className={`px-4 py-2 rounded-[9px] inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeTool === 'DRAW'
                    ? 'bg-[#080808] text-[#D6B66B] shadow-xs'
                    : 'text-[#4A3E2D] hover:text-[#080808]'
                }`}
              >
                <PenTool size={14} />
                <span>Draw Sketch</span>
              </button>
            </div>

            {(textNotes.trim() || hasStrokes) && (
              <button
                type="button"
                onClick={clearAllFold2}
                className="px-2.5 py-2 rounded-lg text-[11px] font-bold bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 flex items-center gap-1 cursor-pointer"
                title="Clear both text and drawing"
              >
                <Trash2 size={12} /> Clear All
              </button>
            )}
          </div>
        </div>

        {/* Drawing Toolbar (compact, always handy when drawing) */}
        {activeTool === 'DRAW' && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFDF7] border border-[#E5DEC9] rounded-xl px-3.5 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-black uppercase text-[#5A4B32]">Pen:</span>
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
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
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
                    className={`px-2 py-0.5 rounded text-[10px] font-black cursor-pointer transition-all ${
                      !isEraser && lineWidth === s.w
                        ? 'bg-[#121212] text-[#C5A059]'
                        : 'text-[#6B645A] hover:text-[#121212]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsEraser((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer transition-all ${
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
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 bg-white text-[#121212] border border-[#E5DEC9] hover:border-[#121212] disabled:opacity-40 cursor-pointer"
                title="Undo stroke"
              >
                <Undo2 size={12} /> Undo
              </button>
              <button
                type="button"
                onClick={clearDrawing}
                disabled={!hasStrokes}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 bg-white text-red-600 border border-red-200 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                title="Clear drawing only"
              >
                <Trash2 size={12} /> Clear Ink
              </button>
            </div>
          </div>
        )}

        {/* Exact Print Box Ratio: Kurthi = Fold 2 Right (97mm × 90mm) | Blouse = Fold 3 (194mm × 68mm) */}
        <div className="flex justify-center">
          <div
            className={`relative w-full ${
              isKurthiPad ? 'max-w-[520px] aspect-[97/90] min-h-[340px]' : 'max-w-[820px] aspect-[194/68] min-h-[210px]'
            } rounded-xl border-2 overflow-hidden shadow-xs transition-colors ${
              activeTool === 'DRAW'
                ? 'border-[#080808] bg-white ring-2 ring-[#D6B66B]/40'
                : 'border-[#C5A059] bg-[#FFFDF7]'
            }`}
          >
            {/* Subtle 1:1 print box scale badge */}
            <div className="pointer-events-none absolute top-2 right-2.5 z-30 px-2 py-0.5 rounded bg-black/5 text-[10px] font-extrabold uppercase tracking-wider text-[#6B645A]">
              {isKurthiPad
                ? activeTool === 'DRAW'
                  ? 'Draw Mode · Fold 2 Right (97×90mm)'
                  : 'Text Mode · Fold 2 Right (97×90mm)'
                : activeTool === 'DRAW'
                  ? 'Draw Mode · Fold 3 (194×68mm)'
                  : 'Text Mode · Fold 3 (194×68mm)'}
            </div>

            {/* Layer 1: Text Input (transparent background so drawing shows right through!) */}
            <textarea
              ref={textareaRef}
              value={textNotes}
              onChange={(e) => onChangeTextNotes(e.target.value)}
              inputMode="text"
              autoComplete="off"
              spellCheck={true}
              placeholder={
                activeTool === 'TEXT'
                  ? isKurthiPad
                    ? 'Write Kurthi notes with Lenovo Smart Pen or keyboard — switch to Draw Sketch to sketch in this exact Fold 2 Right box...'
                    : 'Write notes with Lenovo Smart Pen or keyboard — switch to Draw Sketch to sketch in this exact Fold 3 box...'
                  : ''
              }
              className={`absolute inset-0 w-full h-full p-4 bg-transparent resize-none focus:outline-none text-base sm:text-lg leading-relaxed font-semibold text-[#121212] placeholder:text-[#9A8E7A] ${
                activeTool === 'TEXT' ? 'z-20 pointer-events-auto' : 'z-10 pointer-events-none select-none'
              }`}
            />

            {/* Layer 2: Transparent Drawing Canvas (1:1 print box proportions) */}
            <canvas
              ref={canvasRef}
              width={canvasWidth}
              height={canvasHeight}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onLostPointerCapture={handlePointerUp}
              style={{ touchAction: activeTool === 'DRAW' ? 'none' : 'auto' }}
              className={`absolute inset-0 w-full h-full block bg-transparent ${
                activeTool === 'DRAW' ? 'z-20 pointer-events-auto cursor-crosshair' : 'z-10 pointer-events-none'
              }`}
            />
          </div>
        </div>
      </div>

      {/* 2. Bottom Wear / Extra Third Fold Instructions (Kurthi / Chudidar Mode) */}
      {section === 'CHUDIDAR' && (
        <div className="pt-4 border-t-2 border-[#EFE8D8] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-[#121212] flex items-center gap-1.5">
                <FileText size={15} className="text-[#C5A059]" />
                <span>Third Fold — Bottom Wear Instructions</span>
              </h3>
              <p className="text-[11px] text-[#7A7165]">
                Prints in the Separate Bottom Wear section on Fold 3 for Kurthi / Chudidar orders.
              </p>
            </div>
            {fold3Notes.trim() && (
              <button
                type="button"
                onClick={() => onChangeFold3Notes('')}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={12} /> Clear Bottom Notes
              </button>
            )}
          </div>

          <textarea
            value={fold3Notes}
            onChange={(e) => onChangeFold3Notes(e.target.value)}
            rows={4}
            inputMode="text"
            autoComplete="off"
            spellCheck={true}
            placeholder="Write Bottom Wear instructions here (e.g. palazzo elastic, pocket, ankle zip, patiala pleats)..."
            className="w-full min-h-[120px] p-4 rounded-xl border-2 border-[#C5A059] bg-[#FFFDF7] focus:bg-white focus:border-[#080808] focus:outline-none text-base sm:text-lg leading-relaxed font-semibold text-[#121212] placeholder:text-[#9A8E7A] resize-y"
          />
        </div>
      )}
    </div>
  );
};
