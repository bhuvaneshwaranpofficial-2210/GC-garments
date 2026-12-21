import React from 'react';
import { Share, PlusSquare } from 'lucide-react';

export const PWAInstallGuide: React.FC = () => {
  return (
    <div
      aria-label="Install GCG on your iPhone"
      className="mt-3.5 p-3.5 rounded-[10px] bg-[#111111] border border-[#B89545]/60 space-y-2.5 text-[12px] text-[#FFFDF7]"
    >
      <p className="font-extrabold text-[#D6B66B] uppercase tracking-[0.16em] text-[10.5px]">
        INSTALL GCG ON YOUR IPHONE
      </p>
      <ol className="space-y-2 text-[#F5EBD0]">
        <li className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-[#D6B66B]/15 text-[#D6B66B] text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">
            1
          </span>
          <span>
            Open <strong className="text-white">girirajcitygarments.com</strong> in Safari.
          </span>
        </li>
        <li className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-[#D6B66B]/15 text-[#D6B66B] text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">
            2
          </span>
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span>Tap the</span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-[#D6B66B] font-semibold">
              <Share className="w-3 h-3" /> Share
            </span>
            <span>button.</span>
          </span>
        </li>
        <li className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-[#D6B66B]/15 text-[#D6B66B] text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">
            3
          </span>
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span>Select</span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-[#D6B66B] font-semibold">
              <PlusSquare className="w-3 h-3" /> Add to Home Screen
            </span>
          </span>
        </li>
        <li className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-[#D6B66B]/15 text-[#D6B66B] text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">
            4
          </span>
          <span>
            Tap <strong className="text-white">Add</strong> in the top-right corner.
          </span>
        </li>
      </ol>
    </div>
  );
};
