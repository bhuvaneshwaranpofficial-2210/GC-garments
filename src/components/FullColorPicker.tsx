import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Pipette } from 'lucide-react';

interface FullColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
}

function hslToHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

export const FullColorPicker: React.FC<FullColorPickerProps> = ({ value, onChange }) => {
  const [hue, setHue] = useState<number>(0);
  const [posX, setPosX] = useState<number>(0);
  const [posY, setPosY] = useState<number>(0.5);
  const [hexInput, setHexInput] = useState<string>(value || '#EC4899');
  const areaRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (value && /^#[0-9A-Fa-f]{6}$/.test(value)) {
      setHexInput(value.toUpperCase());
    }
  }, [value]);

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = areaRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      setPosX(x);
      setPosY(y);
      const nextHue = x * 360;
      setHue(nextHue);
      const nextHex = hslToHex(nextHue, 1, 1 - y);
      setHexInput(nextHex);
      onChange(nextHex);
    },
    [onChange]
  );

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (draggingRef.current) updateFromPointer(e.clientX, e.clientY);
    };
    const onUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [updateFromPointer]);

  const handleHueChange = (nextHue: number) => {
    setHue(nextHue);
    setPosX(nextHue / 360);
    const nextHex = hslToHex(nextHue, 1, 1 - posY);
    setHexInput(nextHex);
    onChange(nextHex);
  };

  const handleHexInputChange = (raw: string) => {
    setHexInput(raw.toUpperCase());
    if (/^#[0-9A-Fa-f]{6}$/.test(raw)) {
      onChange(raw.toUpperCase());
    }
  };

  const handleEyeDropper = async () => {
    const EyeDropperApi = (window as any).EyeDropper;
    if (!EyeDropperApi) return;
    try {
      const eyeDropper = new EyeDropperApi();
      const result = await eyeDropper.open();
      if (result?.sRGBHex) {
        const picked = result.sRGBHex.toUpperCase();
        setHexInput(picked);
        onChange(picked);
      }
    } catch {
      // User cancelled eyedropper
    }
  };

  const supportsEyeDropper = typeof window !== 'undefined' && 'EyeDropper' in window;

  return (
    <div className="bg-white border border-[#D7D1C9] rounded-[8px] p-3 shadow-sm space-y-2.5 w-full max-w-xs">
      {/* Large 2D Rainbow Colour Selection Area */}
      <div
        ref={areaRef}
        onMouseDown={(e) => {
          draggingRef.current = true;
          updateFromPointer(e.clientX, e.clientY);
        }}
        className="relative w-full h-44 rounded-lg cursor-crosshair border border-slate-300 overflow-hidden select-none"
        style={{
          backgroundImage:
            'linear-gradient(to bottom, #ffffff 0%, transparent 50%, #000000 100%), linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
        }}
      >
        <div
          className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-md -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{
            left: `${posX * 100}%`,
            top: `${posY * 100}%`,
            backgroundColor: hexInput,
          }}
        />
      </div>

      {/* Rainbow Hue Slider */}
      <input
        type="range"
        min={0}
        max={360}
        value={hue}
        onChange={(e) => handleHueChange(Number(e.target.value))}
        aria-label="Hue slider"
        className="w-full h-3 rounded-lg appearance-none cursor-pointer"
        style={{
          background:
            'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
        }}
      />

      {/* Preview Swatch + HEX Input + Eyedropper */}
      <div className="flex items-center gap-2">
        <span
          className="w-7 h-7 rounded-[6px] border border-slate-300 shrink-0 shadow-xs"
          style={{ backgroundColor: /^#[0-9A-Fa-f]{6}$/.test(hexInput) ? hexInput : '#000000' }}
          title="Selected colour preview"
        />
        <input
          type="text"
          value={hexInput}
          onChange={(e) => handleHexInputChange(e.target.value)}
          maxLength={7}
          placeholder="#EC4899"
          className="flex-1 px-2.5 py-1 text-xs font-mono border border-slate-300 rounded-lg uppercase"
        />
        {supportsEyeDropper && (
          <button
            type="button"
            onClick={handleEyeDropper}
            title="Pick colour from screen"
            className="p-1.5 border border-slate-300 rounded-lg hover:bg-[#E6E3DD] text-slate-700"
          >
            <Pipette className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
