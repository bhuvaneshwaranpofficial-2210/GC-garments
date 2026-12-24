import React, { useState } from 'react';
import {
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Layers,
  MessageCircle,
  Palette,
  Ruler,
  Scissors,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
  Calendar,
  AlertCircle,
  MousePointerClick,
  ArrowRight,
} from 'lucide-react';

interface OnlineTailoringHeroGuideProps {
  currentStep: 1 | 2 | 3 | 4 | 5;
  onJumpToStep?: (step: 1 | 2 | 3 | 4 | 5) => void;
  onOpenGuideModal: (initialTab?: GuideTab) => void;
  onBookAppointment?: () => void;
}

export type GuideTab = 'HOW_TO_ORDER' | 'PHOTO_GUIDE' | 'HOW_TO_SELECT' | 'MEASUREMENTS_FAQ';

const JOURNEY_STEPS: {
  step: 1 | 2 | 3 | 4 | 5;
  title: string;
  short: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { step: 1, title: 'Your Details', short: 'Name & WhatsApp no.', icon: ShieldCheck },
  { step: 2, title: 'Pick Garments', short: 'Blouse, Kurthi & qty', icon: Scissors },
  { step: 3, title: 'Reference Photos', short: 'Fabric or design snap', icon: Camera },
  { step: 4, title: 'Choose Style', short: 'Neck, sleeve & lining', icon: Palette },
  { step: 5, title: 'Submit Free', short: 'Get tailor quotation', icon: CheckCircle2 },
];

export const OnlineTailoringHeroGuide: React.FC<OnlineTailoringHeroGuideProps> = ({
  currentStep,
  onOpenGuideModal,
  onBookAppointment,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(false);

  return (
    <div className="rounded-[18px] bg-gradient-to-br from-[#14110C] via-[#1C1710] to-[#0B0907] border border-[#D6B66B]/70 text-[#FFFDF7] shadow-[0_18px_45px_-20px_rgba(8,8,8,0.55)] overflow-hidden">
      {/* Top Strip */}
      <div className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#D6B66B]/15 border border-[#D6B66B]/50 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-[#E8CC86]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#E8CC86]">
                Online Custom Tailoring Studio
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">
                No Advance Payment Needed
              </span>
            </div>
            <h2 className="font-luxury-serif text-lg sm:text-2xl font-semibold text-white mt-0.5 leading-snug">
              Easy 5-Step Custom Stitching — Designed for First-Time Users
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenGuideModal('PHOTO_GUIDE')}
            className="px-3.5 py-2 rounded-xl bg-[#D6B66B] hover:bg-[#E8CC86] text-[#080808] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-all shadow-sm active:scale-[0.98]"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Photo &amp; Order Guide</span>
          </button>
          {onBookAppointment && (
            <button
              type="button"
              onClick={onBookAppointment}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-[#D6B66B]/40 text-[#FFFDF7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <Calendar className="w-3.5 h-3.5 text-[#E8CC86]" />
              <span className="hidden sm:inline">Book Store Visit</span>
              <span className="sm:hidden">Store Visit</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-[#E8CC86] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <span>{collapsed ? 'Show Steps' : 'Hide'}</span>
            {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Collapsible 5-Step Beginner Journey */}
      {!collapsed && (
        <div className="px-4 sm:px-6 pb-4 pt-1 border-t border-white/10 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
            {JOURNEY_STEPS.map((item) => {
              const Icon = item.icon;
              const isActive = currentStep === item.step;
              const isDone = currentStep > item.step;
              return (
                <div
                  key={item.step}
                  className={`rounded-xl p-2.5 border transition-all flex items-start gap-2.5 ${
                    isActive
                      ? 'bg-[#D6B66B]/20 border-[#D6B66B] shadow-[0_0_20px_rgba(214,182,107,0.18)]'
                      : isDone
                        ? 'bg-emerald-500/15 border-emerald-400/40'
                        : 'bg-white/[0.04] border-white/10'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-extrabold ${
                      isActive
                        ? 'bg-[#D6B66B] text-[#080808]'
                        : isDone
                          ? 'bg-emerald-500 text-white'
                          : 'bg-white/10 text-[#E8CC86]'
                    }`}
                  >
                    {isDone ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-3.5 h-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-white leading-tight truncate">
                      {item.step}. {item.title}
                    </p>
                    <p className="text-[10px] text-[#EFE8D8]/75 leading-tight mt-0.5 truncate">
                      {item.short}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#EFE8D8]/85 pt-0.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Free master-tailor quotation before stitching</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Ruler className="w-3.5 h-3.5 text-[#E8CC86] shrink-0" />
                <span>No measurements required right now (sample garment or store visit supported)</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenGuideModal('HOW_TO_ORDER')}
              className="text-[#E8CC86] hover:text-white font-bold underline underline-offset-2 cursor-pointer inline-flex items-center gap-1"
            >
              <span>See full walkthrough</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/* ───────────────────────────────────────────────────────────────────────────
   CONTEXTUAL STEP COACH BANNER (Shown inside Steps 1–5 in Online Mode)
   ─────────────────────────────────────────────────────────────────────────── */
export const StepCoachBanner: React.FC<{
  step: 1 | 2 | 3 | 4 | 5;
  onOpenGuideModal: (tab: GuideTab) => void;
}> = ({ step, onOpenGuideModal }) => {
  const config: Record<
    1 | 2 | 3 | 4 | 5,
    { title: string; tip: string; ctaLabel: string; tab: GuideTab }
  > = {
    1: {
      title: 'Step 1 Quick Guide — Enter Your Name & WhatsApp Number',
      tip: 'Fill in your Name and 10-digit Mobile/WhatsApp number so our Master Tailor can send your price quotation and order updates. Delivery address is optional if you prefer visiting our store.',
      ctaLabel: 'How Ordering Works',
      tab: 'HOW_TO_ORDER',
    },
    2: {
      title: 'Step 2 Quick Guide — Pick Category & Tap (+) for Quantity',
      tip: 'First tap either "Blouse & Saree" or "Kurti & Others" below. Then tap the (+) button next to each dress you want stitched (example: 2 Blouses, 1 Kurthi). You can mix multiple garments in one order!',
      ctaLabel: 'Need Help Selecting?',
      tab: 'HOW_TO_ORDER',
    },
    3: {
      title: 'Step 3 Quick Guide — Reference Photos (100% Optional)',
      tip: 'Snap or upload photos of your saree, fabric, or favorite neck/sleeve inspiration. Clear daylight photos help our tailor match colors and borders accurately — or tap Continue to skip and discuss later.',
      ctaLabel: 'Open Photo Guide',
      tab: 'PHOTO_GUIDE',
    },
    4: {
      title: 'Step 4 Quick Guide — 3-Tap Style Selection',
      tip: '① Pick a style tab (Front Neck, Back Neck, Sleeve, Lining, Work) → ② Tap your favorite design from our visual catalogue → ③ Tick the garments you want it on & click "Apply".',
      ctaLabel: 'How to Use Design Studio',
      tab: 'HOW_TO_SELECT',
    },
    5: {
      title: 'Step 5 Quick Guide — Review & Place Free Custom Request',
      tip: 'Double-check your selected garments and designs below, then tap "Place Custom Order". You are NOT charged online — our atelier will review and share an itemised quotation on WhatsApp first.',
      ctaLabel: 'What Happens Next?',
      tab: 'MEASUREMENTS_FAQ',
    },
  };

  const c = config[step];

  return (
    <div className="rounded-[12px] bg-gradient-to-r from-[#FAF4E4] via-[#FFFDF7] to-[#FAF4E4] border border-[#D6B66B]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <span className="w-7 h-7 rounded-full bg-[#080808] text-[#E8CC86] flex items-center justify-center shrink-0 mt-0.5">
          <HelpCircle className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-[#080808]">{c.title}</p>
          <p className="text-[11.5px] text-[#4A3E2D] leading-relaxed mt-0.5">{c.tip}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onOpenGuideModal(c.tab)}
        className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#080808] hover:text-[#E8CC86] border border-[#D6B66B] text-[11px] font-bold text-[#080808] shrink-0 cursor-pointer transition-colors"
      >
        {c.ctaLabel}
      </button>
    </div>
  );
};

/* ───────────────────────────────────────────────────────────────────────────
   INLINE VISUAL REFERENCE PHOTO GUIDE CARDS (Displayed directly in Step 3)
   ─────────────────────────────────────────────────────────────────────────── */
export const InlinePhotoReferenceGuide: React.FC<{ onOpenFullGuide: () => void }> = ({ onOpenFullGuide }) => {
  const examples = [
    {
      badge: '1. Saree / Fabric',
      title: 'Lay Fabric Flat in Daylight',
      desc: 'Show the main fabric colour, border & blouse piece together.',
      svg: (
        <svg viewBox="0 0 120 76" className="w-full h-16" aria-hidden="true">
          <rect x="10" y="8" width="100" height="60" rx="8" fill="#FAF2E1" stroke="#D6B66B" strokeWidth="1.5" />
          <rect x="18" y="16" width="84" height="44" rx="4" fill="#8C2332" opacity="0.88" />
          <rect x="18" y="48" width="84" height="12" fill="#D6B66B" opacity="0.9" />
          <line x1="22" y1="54" x2="98" y2="54" stroke="#5A141E" strokeWidth="1.2" strokeDasharray="4 3" />
          <circle cx="94" cy="24" r="7" fill="#FFFDF7" stroke="#D6B66B" strokeWidth="1.5" />
          <path d="M94 20v8M90 24h8" stroke="#8F702E" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      badge: '2. Design Reference',
      title: 'Front / Back Neck Style',
      desc: 'Upload any screenshot or photo of the neck & sleeve look you love.',
      svg: (
        <svg viewBox="0 0 120 76" className="w-full h-16" aria-hidden="true">
          <rect x="10" y="8" width="100" height="60" rx="8" fill="#FAF2E1" stroke="#D6B66B" strokeWidth="1.5" />
          <path d="M40 16 L50 16 Q60 36 70 16 L80 16 L90 30 L82 36 L78 31 L78 60 L42 60 L42 31 L38 36 L30 30 Z" fill="#17140E" stroke="#D6B66B" strokeWidth="1.5" />
          <path d="M51 17 Q60 34 69 17" fill="none" stroke="#E8CC86" strokeWidth="1.8" strokeDasharray="3 2" />
        </svg>
      ),
    },
    {
      badge: '3. Border / Work',
      title: 'Close-Up of Lace or Zari',
      desc: 'Snap close-ups of maggam work, piping, tassels, or zari borders.',
      svg: (
        <svg viewBox="0 0 120 76" className="w-full h-16" aria-hidden="true">
          <rect x="10" y="8" width="100" height="60" rx="8" fill="#FAF2E1" stroke="#D6B66B" strokeWidth="1.5" />
          <circle cx="60" cy="38" r="22" fill="#17140E" stroke="#D6B66B" strokeWidth="2" />
          <circle cx="60" cy="38" r="14" fill="none" stroke="#E8CC86" strokeWidth="1.2" strokeDasharray="3 3" />
          <path d="M60 26 L64 34 L72 38 L64 42 L60 50 L56 42 L48 38 L56 34 Z" fill="#D6B66B" />
        </svg>
      ),
    },
    {
      badge: '4. Sample Fit (Optional)',
      title: 'Best-Fitting Garment',
      desc: 'Optional photo of a well-fitting blouse or kurti for fit reference.',
      svg: (
        <svg viewBox="0 0 120 76" className="w-full h-16" aria-hidden="true">
          <rect x="10" y="8" width="100" height="60" rx="8" fill="#FAF2E1" stroke="#D6B66B" strokeWidth="1.5" />
          <path d="M38 18 L52 18 Q60 28 68 18 L82 18 L92 32 L82 38 L78 33 L78 58 L42 58 L42 33 L38 38 L28 32 Z" fill="#EFE4D4" stroke="#8F702E" strokeWidth="1.6" />
          <line x1="36" y1="45" x2="84" y2="45" stroke="#105C3B" strokeWidth="1.5" strokeDasharray="3 2" />
          <circle cx="36" cy="45" r="2.2" fill="#105C3B" />
          <circle cx="84" cy="45" r="2.2" fill="#105C3B" />
        </svg>
      ),
    },
  ];

  return (
    <div className="rounded-[14px] border border-[#E5D7B8] bg-[#FFFDF7] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sun className="w-4 h-4 text-[#8F702E]" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#080808]">
            What Photos Should I Upload? (Visual Reference Guide)
          </h3>
        </div>
        <button
          type="button"
          onClick={onOpenFullGuide}
          className="text-[11px] font-bold text-[#8F702E] hover:text-[#080808] underline cursor-pointer"
        >
          View Photo Tips (Do&apos;s &amp; Don&apos;ts) →
        </button>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {examples.map((ex) => (
          <div key={ex.badge} className="rounded-xl bg-white border border-[#EFE8D8] p-2.5 space-y-1.5">
            {ex.svg}
            <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#8F702E]">
              {ex.badge}
            </span>
            <p className="text-xs font-bold text-[#080808] leading-tight">{ex.title}</p>
            <p className="text-[10.5px] text-[#4A3E2D] leading-snug">{ex.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ───────────────────────────────────────────────────────────────────────────
   FULL INTERACTIVE GUIDE MODAL (How to Order · Photo Guide · Select · FAQ)
   ─────────────────────────────────────────────────────────────────────────── */
export const TailoringHelpGuideModal: React.FC<{
  open: boolean;
  initialTab: GuideTab;
  onClose: () => void;
}> = ({ open, initialTab, onClose }) => {
  const [tab, setTab] = useState<GuideTab>(initialTab);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-[#FFFDF7] border-2 border-[#D6B66B] rounded-[20px] shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-[#080808] text-[#FFFDF7] px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-[#E8CC86]" />
            <div>
              <h3 className="font-luxury-serif text-lg sm:text-xl font-bold">
                Beginner&apos;s Guide to Online Custom Tailoring
              </h3>
              <p className="text-[11px] text-[#EFE8D8]/80">
                Everything you need to select garments, upload photos, and place your custom order easily.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#D6B66B] text-white hover:text-[#080808] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="px-4 pt-3 pb-2 bg-[#FAF4E8] border-b border-[#E5D7B8] flex flex-wrap gap-1.5">
          {(
            [
              { id: 'HOW_TO_ORDER', label: '1. How to Order', icon: CheckCircle2 },
              { id: 'PHOTO_GUIDE', label: '2. Reference Photo Guide', icon: Camera },
              { id: 'HOW_TO_SELECT', label: '3. How to Select Designs', icon: MousePointerClick },
              { id: 'MEASUREMENTS_FAQ', label: '4. Measurements & After Order', icon: Ruler },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  active
                    ? 'bg-[#080808] text-[#E8CC86] shadow-xs'
                    : 'bg-white text-[#4A3E2D] border border-[#E5D7B8] hover:border-[#D6B66B]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {tab === 'HOW_TO_ORDER' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    num: '01',
                    title: 'Enter Contact & Delivery Info',
                    body: 'Type your Name and 10-digit WhatsApp/Mobile number. Add your address if you want delivery, or leave it blank if you will pick up from the Giriraj City Garments store.',
                  },
                  {
                    num: '02',
                    title: 'Select Garments & Quantity',
                    body: 'Choose "Blouse & Saree" or "Kurti & Others", then tap (+) on the dresses you want stitched. Each garment piece gets its own card so you can customize them individually.',
                  },
                  {
                    num: '03',
                    title: 'Upload Reference Photos (Optional)',
                    body: 'Upload photos of your fabric, saree, or design inspiration from your phone gallery or live camera. You can skip this if you want to share photos later on WhatsApp.',
                  },
                  {
                    num: '04',
                    title: 'Pick Neck, Sleeve & Lining',
                    body: 'Browse our visual 168+ Neck & Sleeve catalogue, pick your favorite styles, and apply them to one or multiple garments at once.',
                  },
                  {
                    num: '05',
                    title: 'Review & Place Free Order',
                    body: 'Check your summary and click "Place Custom Order". You get an instant Order ID. No online payment is taken now — our Master Tailor shares your quotation first!',
                  },
                ].map((s) => (
                  <div key={s.num} className="p-4 rounded-xl bg-white border border-[#EFE8D8] space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#080808] text-[#E8CC86] text-[11px] font-extrabold">
                        STEP {s.num}
                      </span>
                      <h4 className="font-bold text-sm text-[#080808]">{s.title}</h4>
                    </div>
                    <p className="text-xs text-[#4A3E2D] leading-relaxed">{s.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'PHOTO_GUIDE' && (
            <div className="space-y-4">
              <InlinePhotoReferenceGuide onOpenFullGuide={() => {}} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Best Photo Tips (Do&apos;s)</span>
                  </h4>
                  <ul className="text-xs text-emerald-950 space-y-1.5 list-disc pl-4">
                    <li>Take photos near a window or in bright room lighting so fabric shades are accurate.</li>
                    <li>Lay your saree/fabric flat on a table or bed to show the border and blouse piece.</li>
                    <li>Screenshots from Instagram, Pinterest, or WhatsApp work great for neck/sleeve designs.</li>
                    <li>You can upload multiple photos for each garment piece.</li>
                  </ul>
                </div>
                <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" />
                    <span>Avoid These (Don&apos;ts)</span>
                  </h4>
                  <ul className="text-xs text-amber-950 space-y-1.5 list-disc pl-4">
                    <li>Avoid dark, shadowed, or blurry close-ups where the pattern is not visible.</li>
                    <li>Don&apos;t worry if you don&apos;t have photos ready — Step 3 is completely optional!</li>
                    <li>All uploaded photos are encrypted and private — only our Giriraj tailors see them.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {tab === 'HOW_TO_SELECT' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-white border border-[#EFE8D8] space-y-3">
                <h4 className="font-luxury-serif text-lg font-bold text-[#080808] flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#8F702E]" />
                  <span>How to Customize Designs in Step 4 (3 Simple Taps)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#FFFDF7] border border-[#D6B66B]/60 space-y-1">
                    <span className="text-xs font-extrabold text-[#8F702E]">TAP 1 · PICK SECTION</span>
                    <p className="text-xs font-bold text-[#080808]">Choose Front Neck, Back Neck, Sleeve, or Lining</p>
                    <p className="text-[11px] text-[#4A3E2D]">Select what part of the dress you want to style from the left/top options.</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FFFDF7] border border-[#D6B66B]/60 space-y-1">
                    <span className="text-xs font-extrabold text-[#8F702E]">TAP 2 · PICK DESIGN</span>
                    <p className="text-xs font-bold text-[#080808]">Browse Visual Neck &amp; Sleeve Cards</p>
                    <p className="text-[11px] text-[#4A3E2D]">Tap any visual illustration (e.g. Boat Neck, Princess Cut, Elbow Sleeve) to select it.</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FFFDF7] border border-[#D6B66B]/60 space-y-1">
                    <span className="text-xs font-extrabold text-[#8F702E]">TAP 3 · APPLY TO DRESSES</span>
                    <p className="text-xs font-bold text-[#080808]">Tick Garments &amp; Click Apply</p>
                    <p className="text-[11px] text-[#4A3E2D]">If you ordered 3 blouses, you can apply the same lining to all 3 at once, or give each blouse a unique neck!</p>
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#4A3E2D] bg-[#FAF4E4] border border-[#E5D7B8] rounded-xl p-3">
                <strong>Tip:</strong> Not sure about a technical term (like Princess Cut vs 4-Dart)? Leave it blank or type a simple note in Step 1/Step 4 — our Master Tailor will confirm it with you on call/WhatsApp before cutting!
              </p>
            </div>
          )}

          {tab === 'MEASUREMENTS_FAQ' && (
            <div className="space-y-3">
              {[
                {
                  q: 'Do I need to know my body measurements to place an order?',
                  a: 'No! You can place your custom order right now without measurements. After you submit, you can either send a well-fitting sample garment, visit our store for a quick 5-minute measurement, or share measurements with our tailor on WhatsApp.',
                },
                {
                  q: 'When do I pay for my custom tailoring order?',
                  a: 'No payment is collected while submitting this form. Our Master Tailor reviews your garment count, designs, and lining/work requirements and sends you a transparent itemised quotation first.',
                },
                {
                  q: 'How do I send my saree or fabric to Giriraj City Garments?',
                  a: 'Once your quotation is approved, you can drop off your fabric at our store or request local pickup/courier instructions via WhatsApp.',
                },
                {
                  q: 'Can I track my order after placing it?',
                  a: 'Yes! You receive an instant Order ID on confirmation and can track every stage (Cutting → Stitching → Quality Check → Ready for Delivery) in the Track Order or My Account page.',
                },
              ].map((item) => (
                <div key={item.q} className="p-4 rounded-xl bg-white border border-[#EFE8D8] space-y-1">
                  <p className="text-xs font-extrabold text-[#080808]">{item.q}</p>
                  <p className="text-xs text-[#4A3E2D] leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 bg-[#FAF4E8] border-t border-[#E5D7B8] flex flex-wrap items-center justify-between gap-2">
          <a
            href="https://wa.me/919842254642?text=Hi%20Giriraj%20City%20Garments%2C%20I%20need%20help%20placing%20an%20online%20custom%20tailoring%20order."
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:text-emerald-950"
          >
            <MessageCircle className="w-4 h-4 text-emerald-600" />
            <span>Still unsure? Chat with our Tailor on WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#080808] text-[#E8CC86] border border-[#D6B66B] text-xs font-extrabold uppercase tracking-wider cursor-pointer"
          >
            Got It, Continue Order
          </button>
        </div>
      </div>
    </div>
  );
};
