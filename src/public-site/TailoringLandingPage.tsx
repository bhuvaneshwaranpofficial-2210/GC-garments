import React, { useEffect, useState } from 'react';
import { Scissors, Ruler, Palette, Layers, Calendar, CheckCircle2, ArrowRight } from 'lucide-react';
import { GCG_FAQ_ITEMS } from '../data/faqItems';

interface TailoringLandingPageProps {
  onStartTailoring: (garment?: string) => void;
  onBookAppointment: () => void;
  onOpenDesignStudio: () => void;
}

export const TailoringLandingPage: React.FC<TailoringLandingPageProps> = ({
  onStartTailoring,
  onBookAppointment,
  onOpenDesignStudio,
}) => {
  const [garments, setGarments] = useState<any[]>([]);

  useEffect(() => {
    fetch('/api/public/tailoring/options')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.garments)) setGarments(data.garments);
      })
      .catch(() => {});
  }, []);

  const tailoringFaqs = GCG_FAQ_ITEMS.filter((f) =>
    `${f.q} ${f.a}`.toLowerCase().match(/tailor|blouse|measurement|quotation|stitch/)
  ).slice(0, 4);

  return (
    <div className="bg-[#FFFDF7] text-[#080808]">
      {/* Hero */}
      <section className="bg-[#111111] text-[#FFFDF7] py-9 sm:py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1240px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          <div className="lg:col-span-7 space-y-3.5">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#D6B66B] font-semibold">
              Bespoke Ladies Tailoring · Giriraj City Garments
            </p>
            <h1 className="font-luxury-serif text-[28px] sm:text-[36px] lg:text-[40px] leading-tight">
              Precision Tailoring, Guided Measurements &amp; Custom Fit
            </h1>
            <p className="text-sm text-[#EFE8D8] max-w-xl leading-relaxed">
              From bespoke saree blouses and everyday kurthis to festive anarkalis, submit your design preferences, fabric choice, and personal measurements online for an itemised atelier quotation.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onStartTailoring()}
                className="px-6 py-3 rounded-[8px] bg-[#D6B66B] hover:bg-[#D4AE5E] text-[#111111] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>Start Custom Tailoring</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onBookAppointment}
                className="px-6 py-3 rounded-[8px] border border-[#D6B66B]/60 text-[#FFFDF7] hover:bg-white/10 text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Calendar className="w-4 h-4" />
                <span>Book In-Store Measurement</span>
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="w-full aspect-[3/4] rounded-[12px] border border-[#D6B66B]/35 bg-gradient-to-br from-[#1A150E] to-[#0B0908] flex flex-col items-center justify-center p-4 text-center">
              <span className="font-luxury-serif text-3xl text-[#D6B66B]">GCG</span>
              <span className="text-[10px] uppercase tracking-[0.2em] text-white/70 mt-2 font-bold">Bespoke Bridal</span>
            </div>
            <div className="w-full aspect-[3/4] rounded-[12px] border border-[#D6B66B]/35 bg-gradient-to-br from-[#1A150E] to-[#0B0908] flex flex-col items-center justify-center p-4 text-center mt-6">
              <span className="font-luxury-serif text-3xl text-[#D6B66B]">GCG</span>
              <span className="text-[10px] uppercase tracking-[0.2em] text-white/70 mt-2 font-bold">Custom Couture</span>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-1.5">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#111111] font-semibold">How Custom Tailoring Works</p>
          <h2 className="font-luxury-serif text-[24px] sm:text-[28px] text-[#080808]">Six Guided Steps to Your Fit</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { icon: <Scissors className="w-5 h-5 text-[#111111]" />, title: '1. Select Garment', desc: 'Choose from supported GCG garments including Blouse, Long Dress, Kurthi, Salwar, and Saree Falls.' },
            { icon: <Palette className="w-5 h-5 text-[#111111]" />, title: '2. Design & Reference', desc: 'Pick an existing GCG design, upload reference photos, or connect from Design Studio.' },
            { icon: <Layers className="w-5 h-5 text-[#111111]" />, title: '3. Fabric Selection', desc: 'Select available GCG fabrics, provide your own fabric, or request atelier fabric assistance.' },
            { icon: <Ruler className="w-5 h-5 text-[#111111]" />, title: '4. Measurement Studio', desc: 'Enter new measurements in inches or cm, reuse a saved profile, or request in-store measurement.' },
            { icon: <CheckCircle2 className="w-5 h-5 text-[#111111]" />, title: '5. Review & Submit', desc: 'Review every detail and submit your request for a unique tracking reference.' },
            { icon: <Calendar className="w-5 h-5 text-[#111111]" />, title: '6. Quotation Review', desc: 'Receive an itemised quotation from our studio and approve or request revisions in your account.' },
          ].map((step) => (
            <div key={step.title} className="panel-luxury rounded-[12px] border border-[#EFE8D8] p-6 space-y-2.5">
              {step.icon}
              <h3 className="font-luxury-serif text-xl text-[#080808]">{step.title}</h3>
              <p className="text-xs text-[#4A3E2D] leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Supported Garments from DB */}
      {garments.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-14 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#EFE8D8] pb-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#111111] font-semibold">Tailoring Catalogue</p>
              <h2 className="font-luxury-serif text-3xl text-[#080808]">Supported Garment Types</h2>
            </div>
            <button
              type="button"
              onClick={onOpenDesignStudio}
              className="text-xs font-semibold text-[#111111] hover:underline cursor-pointer"
            >
              Open Design Studio →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {garments.map((g) => (
              <div key={g.garmentId || g.name} className="card-luxury rounded-[12px] border border-[#EFE8D8] p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-1.5">
                  <h3 className="font-luxury-serif text-xl text-[#080808]">{g.name}</h3>
                  {g.description && <p className="text-xs text-[#4A3E2D]">{g.description}</p>}
                  {Number(g.basePrice) > 0 && (
                    <p className="text-xs font-semibold text-[#111111]">Starting from ₹{Number(g.basePrice).toLocaleString('en-IN')}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onStartTailoring(g.name)}
                  className="w-full py-2.5 border border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  Tailor {g.name}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FAQs */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-4">
        <h2 className="font-luxury-serif text-2xl text-[#080808]">Tailoring Questions</h2>
        <div className="space-y-3">
          {tailoringFaqs.map((item, idx) => (
            <div key={idx} className="bg-white border border-[#EFE8D8] p-5 space-y-1.5">
              <h3 className="font-luxury-serif text-lg text-[#080808]">{item.q}</h3>
              <p className="text-xs text-[#4A3E2D] leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
