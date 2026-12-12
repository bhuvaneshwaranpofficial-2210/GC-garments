import React from 'react';
import {
  MAIN_BODY_MEASUREMENTS,
  TOP_TYPE_REFERENCES,
  SLEEVE_CATEGORY_REFERENCES,
  LONG_DRESS_MEASUREMENTS,
  LongDressMeasurementDef,
} from '../data/longDressMeasurements';

export {
  MAIN_BODY_MEASUREMENTS,
  TOP_TYPE_REFERENCES,
  SLEEVE_CATEGORY_REFERENCES,
  LONG_DRESS_MEASUREMENTS,
};
export type { LongDressMeasurementDef };

export const APPROVED_MEASUREMENT_DIAGRAM_URL = '/images/measurement-reference-diagram.png?v=16';
export const NECK_HEIGHT_GUIDE_URL = '/images/neck-height-guide.png?v=6';

/**
 * Generates the Neck Height Measurement Guide (20 Front Neck Height & 21 Back Neck Height)
 * using the clean raster diagram (/images/neck-height-guide.png).
 */
export function buildNeckHeightGuideSVG(): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  const imgUrl = `${origin}${NECK_HEIGHT_GUIDE_URL}`;

  return `<div style="width:100%;display:flex;justify-content:center;background:#FFFFFF;border-top:1px solid #EFE8D8;padding-top:6px;margin-top:6px;">
  <img
    src="${imgUrl}"
    alt="FRONT NECK HEIGHT (20) and BACK NECK HEIGHT (21) Measurement Guide"
    style="width:100%;max-height:66mm;height:auto;object-fit:contain;display:block;margin:0 auto;"
  />
</div>`;
}

/**
 * Generates the exact approved & locked Full Body Measurement + Sleeve + Arm Hole Measurement diagram
 * using the exact reference image provided by the user (/images/measurement-reference-diagram.png),
 * plus the 20 Front Neck Height & 21 Back Neck Height measurement guide directly below it.
 */
export function buildApprovedMeasurementDiagramSVG(
  activeCode?: string | null,
  options?: { showNeckHeightGuide?: boolean }
): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  const imgUrl = `${origin}${APPROVED_MEASUREMENT_DIAGRAM_URL}`;
  const activeAttr = activeCode ? ` data-active-code="${activeCode}"` : '';
  const includeNeck = options?.showNeckHeightGuide !== false;

  return `<div class="approved-measurement-diagram"${activeAttr} style="width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#FFFFFF;">
  <img
    src="${imgUrl}"
    alt="FULL BODY MEASUREMENT and SLEEVE + ARM HOLE MEASUREMENT Reference Diagram (1-18, SL1-SL5)"
    style="width:100%;max-height:185mm;height:auto;object-fit:contain;display:block;margin:0 auto;"
  />
  ${includeNeck ? buildNeckHeightGuideSVG() : ''}
</div>`;
}

interface LongDressIllustrationProps {
  activeNum: number | null;
  completedNums?: Set<number>;
  onSelectNum?: (num: number) => void;
  activeCode?: string | null;
  showNeckHeightGuide?: boolean;
}

export const LongDressIllustration: React.FC<LongDressIllustrationProps> = ({
  activeNum,
  activeCode,
  showNeckHeightGuide = true,
}) => {
  const code = activeCode || (activeNum ? String(activeNum) : null);

  return (
    <div
      className="bg-white rounded-[8px] border border-[#EFE8D8] p-2 sm:p-3 shadow-xs flex flex-col items-center gap-2"
      data-active-code={code || undefined}
    >
      <img
        src={APPROVED_MEASUREMENT_DIAGRAM_URL}
        alt="FRONT VIEW and SIDE VIEW Measurement Reference Diagram"
        className="w-full h-auto max-h-[600px] object-contain block mx-auto select-none"
      />
      {/* 20 Front Neck Height & 21 Back Neck Height Guide Below Mannequin (Blouse workflow only) */}
      {showNeckHeightGuide && (
        <div
          className="w-full"
          dangerouslySetInnerHTML={{ __html: buildNeckHeightGuideSVG() }}
        />
      )}
      {code && (
        <div className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-[5px] bg-[#111111]/10 text-[#111111] text-xs font-bold">
          <span>Active Reference:</span>
          <span className="px-1.5 py-0.5 rounded bg-[#111111] text-white font-black">{code}</span>
        </div>
      )}
    </div>
  );
};
