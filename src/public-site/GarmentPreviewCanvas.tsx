import React from 'react';
import { Info } from 'lucide-react';

export interface GarmentPreviewProps {
  garmentName: string;
  garmentCategory: string;
  view: 'front' | 'back' | 'side';
  colorHex: string;
  colorName: string;
  fabricCategory?: string;
  fabricName?: string;
  frontNeckName?: string;
  backNeckName?: string;
  sleeveName?: string;
  sleeveLength?: string;
  borderStyle?: string;
  liningOption?: string;
  workNames?: string[];
}

function getNeckPath(neckName: string | undefined, isBack: boolean): string {
  const n = (neckName || '').toLowerCase();
  if (n.includes('boat')) return 'M 92 66 Q 120 76 148 66 L 148 56 L 92 56 Z';
  if (n.includes('v-neck') || n.includes('v neck')) return 'M 98 56 L 120 104 L 142 56 Z';
  if (n.includes('sweetheart')) return 'M 96 56 L 96 76 Q 108 92 120 82 Q 132 92 144 76 L 144 56 Z';
  if (n.includes('square')) return 'M 98 56 L 98 92 L 142 92 L 142 56 Z';
  if (n.includes('deep') || isBack) return 'M 96 56 Q 120 112 144 56 Z';
  return 'M 98 56 Q 120 92 142 56 Z'; // Classic Round
}

function getSleeveHeight(sleeveLength?: string, sleeveName?: string): number {
  const s = `${sleeveLength || ''} ${sleeveName || ''}`.toLowerCase();
  if (s.includes('sleeveless')) return 0;
  if (s.includes('cap')) return 24;
  if (s.includes('short')) return 44;
  if (s.includes('elbow')) return 72;
  if (s.includes('three') || s.includes('3/4')) return 96;
  if (s.includes('full')) return 124;
  return 64;
}

export const GarmentPreviewCanvas: React.FC<GarmentPreviewProps> = ({
  garmentName,
  garmentCategory,
  view,
  colorHex,
  colorName,
  fabricCategory,
  fabricName,
  frontNeckName,
  backNeckName,
  sleeveName,
  sleeveLength,
  borderStyle,
  liningOption,
  workNames = [],
}) => {
  const cat = (garmentCategory || garmentName || '').toLowerCase();
  const isLong = cat.includes('anarkali') || cat.includes('frock') || cat.includes('dress') || cat.includes('nighty') || cat.includes('lehanga');
  const isKurti = cat.includes('kurti') || cat.includes('kurthi') || cat.includes('chudi') || cat.includes('salwar') || cat.includes('top');
  const bodyBottomY = isLong ? 290 : isKurti ? 245 : 178;
  const flareWidth = isLong ? 46 : isKurti ? 16 : 4;

  const sleeveLenPx = getSleeveHeight(sleeveLength, sleeveName);
  const isBack = view === 'back';
  const activeNeck = isBack ? backNeckName : frontNeckName;
  const neckCutout = getNeckPath(activeNeck, isBack);
  const hasGoldBorder = (borderStyle || '').toLowerCase().includes('gold') || (borderStyle || '').toLowerCase().includes('zari');
  const hasContrastBorder = Boolean(borderStyle && borderStyle !== 'None');
  const borderStroke = hasGoldBorder ? '#C8B88A' : hasContrastBorder ? '#FFFFFF' : 'rgba(41,38,37,0.35)';

  const fabricType = (fabricCategory || fabricName || 'Silk').toLowerCase();
  const patternId = fabricType.includes('brocade')
    ? 'tex-brocade'
    : fabricType.includes('cotton')
      ? 'tex-cotton'
      : 'tex-silk';

  return (
    <div className="bg-[#F7F5EF] border border-[#E8E4DC] p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between border-b border-[#E8E4DC] pb-2">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#171717] font-bold">
            Layered Preview ({view.toUpperCase()} VIEW)
          </p>
          <p className="text-sm font-luxury-serif text-[#242424]">{garmentName || 'Select Garment'}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#777777]">
          <span
            className="w-4 h-4 rounded-full border border-[#E8E4DC]"
            style={{ backgroundColor: colorHex || '#171717' }}
          />
          <span>{colorName || 'Burgundy'}</span>
        </div>
      </div>

      <div className="flex justify-center bg-white border border-[#E8E4DC] py-4">
        <svg viewBox="0 0 240 320" className="w-full max-w-[260px] h-auto" role="img" aria-label={`${garmentName} ${view} preview`}>
          <defs>
            <pattern id="tex-silk" width="12" height="12" patternUnits="userSpaceOnUse">
              <path d="M0 12 L12 0" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
            </pattern>
            <pattern id="tex-cotton" width="8" height="8" patternUnits="userSpaceOnUse">
              <path d="M0 4 H8 M4 0 V8" stroke="rgba(255,255,255,0.1)" strokeWidth="0.7" />
            </pattern>
            <pattern id="tex-brocade" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="8" cy="8" r="2.2" fill="rgba(185,154,103,0.32)" />
            </pattern>
          </defs>

          {/* Sleeves */}
          {sleeveLenPx > 0 && view !== 'side' && (
            <g>
              <path
                d={`M 74 62 L ${52 - Math.min(18, sleeveLenPx * 0.14)} ${62 + sleeveLenPx} L ${72 - Math.min(10, sleeveLenPx * 0.08)} ${66 + sleeveLenPx} L 78 96 Z`}
                fill={colorHex || '#171717'}
                stroke={borderStroke}
                strokeWidth={hasContrastBorder ? '2.2' : '1.2'}
              />
              <path
                d={`M 166 62 L ${188 + Math.min(18, sleeveLenPx * 0.14)} ${62 + sleeveLenPx} L ${168 + Math.min(10, sleeveLenPx * 0.08)} ${66 + sleeveLenPx} L 162 96 Z`}
                fill={colorHex || '#171717'}
                stroke={borderStroke}
                strokeWidth={hasContrastBorder ? '2.2' : '1.2'}
              />
            </g>
          )}

          {/* Garment Silhouette Body */}
          {view === 'side' ? (
            <path
              d={`M 96 58 L 138 62 L ${146 + flareWidth * 0.4} ${bodyBottomY} L ${92 - flareWidth * 0.3} ${bodyBottomY} Z`}
              fill={colorHex || '#171717'}
              stroke={borderStroke}
              strokeWidth={hasContrastBorder ? '2.2' : '1.2'}
            />
          ) : (
            <path
              d={`M 74 62 L 98 56 L 142 56 L 166 62 L 162 118 L ${162 + flareWidth} ${bodyBottomY} L ${78 - flareWidth} ${bodyBottomY} L 78 118 Z`}
              fill={colorHex || '#171717'}
              stroke={borderStroke}
              strokeWidth={hasContrastBorder ? '2.5' : '1.2'}
            />
          )}

          {/* Fabric Texture Overlay */}
          {view !== 'side' && (
            <path
              d={`M 74 62 L 98 56 L 142 56 L 166 62 L 162 118 L ${162 + flareWidth} ${bodyBottomY} L ${78 - flareWidth} ${bodyBottomY} L 78 118 Z`}
              fill={`url(#${patternId})`}
              pointerEvents="none"
            />
          )}

          {/* Neck Cutout Overlay */}
          {view !== 'side' && (
            <path d={neckCutout} fill="#FFFFFF" stroke={borderStroke} strokeWidth={hasContrastBorder ? '2' : '1.2'} />
          )}

          {/* Hem / Border Highlight */}
          {hasContrastBorder && view !== 'side' && (
            <line
              x1={78 - flareWidth}
              y1={bodyBottomY - 5}
              x2={162 + flareWidth}
              y2={bodyBottomY - 5}
              stroke={borderStroke}
              strokeWidth="4"
            />
          )}

          {/* Embroidery / Work Accent Dots */}
          {workNames.length > 0 && view !== 'side' && (
            <g fill="#C8B88A">
              <circle cx="110" cy="112" r="2" />
              <circle cx="120" cy="116" r="2.2" />
              <circle cx="130" cy="112" r="2" />
            </g>
          )}
        </svg>
      </div>

      {/* Live Configuration Spec Summary */}
      <div className="grid grid-cols-2 gap-2 text-xs bg-white border border-[#E8E4DC] p-3">
        <div><span className="text-[#777777]">Fabric:</span> <strong>{fabricName || 'Not selected'}</strong></div>
        <div><span className="text-[#777777]">Lining:</span> <strong>{liningOption || 'Standard'}</strong></div>
        <div><span className="text-[#777777]">Front Neck:</span> <strong>{frontNeckName || 'Classic Round'}</strong></div>
        <div><span className="text-[#777777]">Back Neck:</span> <strong>{backNeckName || 'Classic Round'}</strong></div>
        <div><span className="text-[#777777]">Sleeve:</span> <strong>{sleeveName || sleeveLength || 'Elbow'}</strong></div>
        <div><span className="text-[#777777]">Border:</span> <strong>{borderStyle || 'None'}</strong></div>
      </div>

      <div className="flex items-start gap-2 text-[11px] text-[#777777] bg-white/70 border border-[#E8E4DC] p-2.5">
        <Info className="w-4 h-4 text-[#171717] shrink-0 mt-0.5" />
        <span>
          Approximate layered silhouette preview. Exact fabric drape, handwork, and bespoke fitting are crafted by our master tailors.
        </span>
      </div>
    </div>
  );
};
