import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Save,
  Copy,
  Trash2,
  ArrowRight,
  Send,
  Layers,
  Palette,
  Scissors,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { CustomerRecord } from '../types/order';
import { GarmentPreviewCanvas } from './GarmentPreviewCanvas';

export interface DesignStudioConfig {
  designProjectId?: string;
  garmentId: string;
  garmentName: string;
  garmentCategory: string;
  fabricId?: string;
  fabricName?: string;
  customerProvidedFabric: boolean;
  colorName: string;
  colorHex: string;
  frontNeckId?: string;
  frontNeckName?: string;
  backNeckId?: string;
  backNeckName?: string;
  sleeveId?: string;
  sleeveName?: string;
  sleeveLength: string;
  borderStyle: string;
  liningOption: string;
  workIds: string[];
  workNames: string[];
  designNotes: string;
  quotationSnapshot?: any;
}

interface DesignStudioPageProps {
  initialSection?: 'create' | 'my-designs' | 'detail';
  initialDesignId?: string;
  loggedInCustomer: CustomerRecord | null;
  onNavigateAccount: () => void;
  onProceedToTailoring: (config: DesignStudioConfig) => void;
  onSectionChange?: (section: 'create' | 'my-designs', designId?: string) => void;
}

const COLOR_SWATCHES = [
  { name: 'Royal Burgundy', hex: '#571B2A' },
  { name: 'Champagne Gold', hex: '#B99A67' },
  { name: 'Emerald Silk', hex: '#1B5E4A' },
  { name: 'Midnight Indigo', hex: '#1E2A4A' },
  { name: 'Rosewood Blush', hex: '#9E4B5A' },
  { name: 'Warm Ivory', hex: '#E8DFD1' },
  { name: 'Mustard Ochre', hex: '#C68B2C' },
  { name: 'Deep Charcoal', hex: '#292625' },
];

const SLEEVE_LENGTHS = ['Sleeveless', 'Cap', 'Short', 'Elbow', 'Three-Quarter', 'Full'];
const BORDER_STYLES = ['None', 'Gold Zari Border', 'Contrast Piping', 'Lace Trim'];
const LINING_OPTIONS = ['Cotton Lining', 'Crepe Lining', 'No Lining'];

export const DesignStudioPage: React.FC<DesignStudioPageProps> = ({
  initialSection = 'create',
  initialDesignId,
  loggedInCustomer,
  onNavigateAccount,
  onProceedToTailoring,
  onSectionChange,
}) => {
  const [activeTab, setActiveTab] = useState<'STUDIO' | 'SAVED'>(initialSection === 'my-designs' ? 'SAVED' : 'STUDIO');
  const [garments, setGarments] = useState<any[]>([]);
  const [fabrics, setFabrics] = useState<any[]>([]);
  const [designs, setDesigns] = useState<any[]>([]);
  const [works, setWorks] = useState<any[]>([]);
  const [savedDesigns, setSavedDesigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'front' | 'back' | 'side'>('front');
  const [title, setTitle] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [quote, setQuote] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [selectedGarmentId, setSelectedGarmentId] = useState('');
  const [selectedFabricId, setSelectedFabricId] = useState('');
  const [customerProvidedFabric, setCustomerProvidedFabric] = useState(false);
  const [selectedColor, setSelectedColor] = useState(COLOR_SWATCHES[0]);
  const [frontNeckId, setFrontNeckId] = useState('');
  const [backNeckId, setBackNeckId] = useState('');
  const [sleeveId, setSleeveId] = useState('');
  const [sleeveLength, setSleeveLength] = useState('Elbow');
  const [borderStyle, setBorderStyle] = useState('None');
  const [liningOption, setLiningOption] = useState('Cotton Lining');
  const [selectedWorkIds, setSelectedWorkIds] = useState<string[]>([]);
  const [designNotes, setDesignNotes] = useState('');

  const authHeaders = () => {
    const token =
      localStorage.getItem('giriraj_public_token') ||
      localStorage.getItem('giriraj_staff_token') ||
      '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  useEffect(() => {
    if (initialSection === 'my-designs') setActiveTab('SAVED');
    else if (initialSection === 'create') setActiveTab('STUDIO');
  }, [initialSection]);

  useEffect(() => {
    if (onSectionChange) {
      onSectionChange(activeTab === 'SAVED' ? 'my-designs' : 'create', editingId || initialDesignId);
    }
  }, [activeTab, editingId]);

  useEffect(() => {
    setLoading(true);
    fetch('/api/public/tailoring/options')
      .then((r) => (r.ok ? r.json() : {}))
      .then((data: any) => {
        const g = Array.isArray(data.garments) ? data.garments : [];
        const f = Array.isArray(data.fabrics) ? data.fabrics : [];
        const d = Array.isArray(data.designs) ? data.designs : [];
        const w = Array.isArray(data.works) ? data.works : [];
        setGarments(g);
        setFabrics(f);
        setDesigns(d);
        setWorks(w);
        if (g[0]) setSelectedGarmentId(g[0].garmentId);
        if (f[0]) setSelectedFabricId(f[0].fabricId);
      })
      .finally(() => setLoading(false));
  }, []);

  const loadSavedDesigns = async () => {
    const token = localStorage.getItem('giriraj_public_token') || localStorage.getItem('giriraj_staff_token');
    if (!token && !loggedInCustomer?.customerId) return;
    const res = await fetch('/api/designs', {
      credentials: 'include',
      cache: 'no-store',
      headers: authHeaders(),
    });
    if (res.ok) {
      const list = await res.json();
      setSavedDesigns(Array.isArray(list) ? list : []);
    }
  };

  useEffect(() => {
    loadSavedDesigns();
  }, [loggedInCustomer?.customerId]);

  useEffect(() => {
    if (!selectedGarmentId) return;
    const designIds = [frontNeckId, backNeckId, sleeveId].filter(Boolean);
    fetch('/api/public/tailoring/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        garmentId: selectedGarmentId,
        fabricId: customerProvidedFabric ? undefined : selectedFabricId || undefined,
        customerProvidedFabric,
        designIds,
        workIds: selectedWorkIds,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok && data.quote) setQuote(data.quote);
      })
      .catch(() => {});
  }, [selectedGarmentId, selectedFabricId, customerProvidedFabric, frontNeckId, backNeckId, sleeveId, selectedWorkIds]);

  const currentGarment = garments.find((g) => g.garmentId === selectedGarmentId);
  const currentFabric = fabrics.find((f) => f.fabricId === selectedFabricId);
  const frontNeckList = designs.filter((d) => d.designCategory === 'FRONT_NECK');
  const backNeckList = designs.filter((d) => d.designCategory === 'BACK_NECK');
  const sleeveList = designs.filter((d) => d.designCategory === 'SLEEVE');

  const frontNeckObj = frontNeckList.find((d) => d.designId === frontNeckId);
  const backNeckObj = backNeckList.find((d) => d.designId === backNeckId);
  const sleeveObj = sleeveList.find((d) => d.designId === sleeveId);
  const selectedWorks = works.filter((w) => selectedWorkIds.includes(w.workId));

  const buildConfig = (): DesignStudioConfig => ({
    designProjectId: editingId || undefined,
    garmentId: selectedGarmentId,
    garmentName: currentGarment?.name || 'Custom Garment',
    garmentCategory: currentGarment?.category || 'Custom',
    fabricId: customerProvidedFabric ? undefined : selectedFabricId,
    fabricName: customerProvidedFabric ? 'Customer Provided Fabric' : currentFabric?.name || '',
    customerProvidedFabric,
    colorName: selectedColor.name,
    colorHex: selectedColor.hex,
    frontNeckId: frontNeckId || undefined,
    frontNeckName: frontNeckObj?.name || 'Classic Round',
    backNeckId: backNeckId || undefined,
    backNeckName: backNeckObj?.name || 'Classic Round',
    sleeveId: sleeveId || undefined,
    sleeveName: sleeveObj?.name || sleeveLength,
    sleeveLength,
    borderStyle,
    liningOption,
    workIds: selectedWorkIds,
    workNames: selectedWorks.map((w) => w.name),
    designNotes,
    quotationSnapshot: quote,
  });

  const handleSaveDesign = async () => {
    setStatusMsg(null);
    if (!loggedInCustomer) {
      setStatusMsg({ type: 'err', text: 'Please sign in to your Customer Account to save designs.' });
      return;
    }
    if (!selectedGarmentId) return;
    setBusy(true);
    try {
      const cfg = buildConfig();
      const payload = {
        ...cfg,
        customerId: loggedInCustomer.customerId,
        title: title.trim() || `${cfg.garmentName} — ${cfg.colorName}`,
        silhouette: { view, style: cfg.garmentCategory },
        previewConfig: { view, borderStyle, sleeveLength },
      };
      const url = editingId ? `/api/designs/${encodeURIComponent(editingId)}` : '/api/designs';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        credentials: 'include',
        cache: 'no-store',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Could not save design.' });
        return;
      }
      setEditingId(data.designProjectId);
      setStatusMsg({ type: 'ok', text: `Design "${data.title}" saved successfully.` });
      await loadSavedDesigns();
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async (designProjectId: string) => {
    const res = await fetch(`/api/designs/${encodeURIComponent(designProjectId)}/duplicate`, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: authHeaders(),
    });
    if (res.ok) await loadSavedDesigns();
  };

  const handleDelete = async (designProjectId: string) => {
    const res = await fetch(`/api/designs/${encodeURIComponent(designProjectId)}`, {
      method: 'DELETE',
      credentials: 'include',
      cache: 'no-store',
      headers: authHeaders(),
    });
    if (res.ok) await loadSavedDesigns();
  };

  const handleSubmitForApproval = async (designProjectId: string) => {
    const res = await fetch(`/api/designs/${encodeURIComponent(designProjectId)}/submit`, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: authHeaders(),
      body: JSON.stringify({ action: 'SUBMITTED', note: 'Submitted from Design Studio' }),
    });
    if (res.ok) await loadSavedDesigns();
  };

  const loadIntoStudio = (d: any) => {
    setEditingId(d.designProjectId);
    setTitle(d.title || '');
    setSelectedGarmentId(d.garmentId || '');
    setSelectedFabricId(d.fabricId || '');
    setCustomerProvidedFabric(Boolean(d.customerProvidedFabric));
    setSelectedColor({ name: d.colorName || 'Royal Burgundy', hex: d.colorHex || '#171717' });
    setFrontNeckId(d.frontNeckId || '');
    setBackNeckId(d.backNeckId || '');
    setSleeveId(d.sleeveId || '');
    setSleeveLength(d.sleeveLength || 'Elbow');
    setBorderStyle(d.borderStyle || 'None');
    setLiningOption(d.liningOption || 'Cotton Lining');
    setSelectedWorkIds(Array.isArray(d.workIds) ? d.workIds : []);
    setDesignNotes(d.designNotes || '');
    setActiveTab('STUDIO');
  };

  return (
    <div className="bg-[#F7F5EF] min-h-screen">
      {/* Studio Landing Header */}
      <section className="bg-[#0D0D0D] text-white border-b border-[#C8B88A]/40 py-10 px-5 md:px-8">
        <div className="max-w-[1360px] mx-auto flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#C8B88A] font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Giriraj Custom Design Studio</span>
            </div>
            <h1 className="font-luxury-serif text-3xl md:text-5xl text-white">
              Your Style. Your Design. Your Perfect Fit.
            </h1>
            <p className="text-sm text-[#F7F5EF]/80">
              Configure your silhouette, fabric, colour palette, neckline, and sleeve detailing, then proceed seamlessly into Guided Tailoring with live studio pricing.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('STUDIO')}
              className={`px-5 py-2.5 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                activeTab === 'STUDIO'
                  ? 'bg-[#C8B88A] text-[#242424] border-[#C8B88A]'
                  : 'bg-transparent text-white border-white/40 hover:border-white'
              }`}
            >
              Design Configurator
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('SAVED')}
              className={`px-5 py-2.5 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                activeTab === 'SAVED'
                  ? 'bg-[#C8B88A] text-[#242424] border-[#C8B88A]'
                  : 'bg-transparent text-white border-white/40 hover:border-white'
              }`}
            >
              Saved Designs ({savedDesigns.length})
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-[1360px] mx-auto px-5 md:px-8 py-8">
        {activeTab === 'SAVED' ? (
          <div className="space-y-6">
            {!loggedInCustomer ? (
              <div className="bg-white border border-[#E8E4DC] p-8 text-center space-y-3">
                <p className="text-base font-medium text-[#242424]">Sign in to view and manage your saved design projects.</p>
                <button type="button" onClick={onNavigateAccount} className="btn-luxury-primary cursor-pointer">
                  Sign In / Register
                </button>
              </div>
            ) : savedDesigns.length === 0 ? (
              <div className="bg-white border border-[#E8E4DC] p-8 text-center space-y-3">
                <p className="text-base font-medium text-[#242424]">You have no saved designs yet.</p>
                <button type="button" onClick={() => setActiveTab('STUDIO')} className="btn-luxury-primary cursor-pointer">
                  Start Designing
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {savedDesigns.map((d) => (
                  <div key={d.designProjectId} className="bg-white border border-[#E8E4DC] p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-luxury-serif text-lg text-[#242424]">{d.title}</h3>
                        <p className="text-xs text-[#777777]">{d.garmentName} • {d.colorName}</p>
                      </div>
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-[#F7F5EF] border border-[#E8E4DC] text-[#171717]">
                        {d.status}
                      </span>
                    </div>
                    <div className="text-xs text-[#777777] space-y-1 border-t border-[#E8E4DC] pt-2">
                      <p>Fabric: {d.fabricName || 'Standard'}</p>
                      <p>Sleeve: {d.sleeveName || d.sleeveLength} • Lining: {d.liningOption}</p>
                      {d.quotationSnapshot?.totalAmount ? (
                        <p className="font-bold text-[#171717]">Est. Quote: ₹{Number(d.quotationSnapshot.totalAmount).toLocaleString('en-IN')}</p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2">
                      <button type="button" onClick={() => loadIntoStudio(d)} className="px-3 py-1.5 border border-[#E8E4DC] text-xs font-bold hover:border-[#171717] cursor-pointer">
                        Edit
                      </button>
                      <button type="button" onClick={() => handleDuplicate(d.designProjectId)} className="px-3 py-1.5 border border-[#E8E4DC] text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                        <Copy className="w-3 h-3" /> Duplicate
                      </button>
                      {d.status === 'DRAFT' && (
                        <button type="button" onClick={() => handleSubmitForApproval(d.designProjectId)} className="px-3 py-1.5 border border-[#171717] text-[#171717] text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                          <Send className="w-3 h-3" /> Submit
                        </button>
                      )}
                      <button type="button" onClick={() => handleDelete(d.designProjectId)} className="px-3 py-1.5 border border-red-200 text-red-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : loading ? (
          <div className="py-16 text-center text-sm text-[#777777]">Loading studio options...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Sticky Layered Preview */}
            <div id="studio-preview-panel" className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
              <div className="flex gap-2">
                {(['front', 'back', 'side'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setView(v)}
                    className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                      view === v ? 'bg-[#171717] text-white border-[#171717]' : 'bg-white text-[#242424] border-[#E8E4DC]'
                    }`}
                  >
                    {v} View
                  </button>
                ))}
              </div>
              <GarmentPreviewCanvas
                garmentName={currentGarment?.name || 'Custom Garment'}
                garmentCategory={currentGarment?.category || 'Blouse'}
                view={view}
                colorHex={selectedColor.hex}
                colorName={selectedColor.name}
                fabricCategory={currentFabric?.category}
                fabricName={customerProvidedFabric ? 'Customer Provided Fabric' : currentFabric?.name}
                frontNeckName={frontNeckObj?.name}
                backNeckName={backNeckObj?.name}
                sleeveName={sleeveObj?.name}
                sleeveLength={sleeveLength}
                borderStyle={borderStyle}
                liningOption={liningOption}
                workNames={selectedWorks.map((w) => w.name)}
              />

              {/* Authoritative Quotation Card */}
              {quote && (
                <div className="bg-white border border-[#E8E4DC] p-5 space-y-2 text-sm">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#171717] font-bold">
                    Live Studio Quotation
                  </p>
                  <div className="flex justify-between text-xs text-[#777777]"><span>Tailoring Base</span><span>₹{quote.basePrice}</span></div>
                  <div className="flex justify-between text-xs text-[#777777]"><span>Fabric Charge</span><span>₹{quote.fabricCharge}</span></div>
                  <div className="flex justify-between text-xs text-[#777777]"><span>Design Customizations</span><span>₹{quote.designCharges}</span></div>
                  <div className="flex justify-between text-xs text-[#777777]"><span>Additional Work</span><span>₹{quote.additionalWorkCharges}</span></div>
                  <div className="flex justify-between font-bold text-[#242424] border-t border-[#E8E4DC] pt-2">
                    <span>Estimated Total</span>
                    <span className="text-[#171717]">₹{quote.totalAmount}</span>
                  </div>
                  <p className="text-[11px] text-[#777777]">
                    Advance ({quote.advancePercentage}%): ₹{quote.advanceAmount} • Est. Turnaround: {quote.turnaroundDays} days
                  </p>
                </div>
              )}
            </div>

            {/* Right: Configuration Controls */}
            <div className="lg:col-span-7 bg-white border border-[#E8E4DC] p-6 space-y-6">
              {statusMsg && (
                <div className={`p-3 border text-xs font-medium flex items-center gap-2 ${statusMsg.type === 'ok' ? 'bg-[#EEEAE1] border-[#C8B88A] text-[#171717]' : 'bg-red-50 border-red-200 text-red-700'}`}>
                  {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                  <span>{statusMsg.text}</span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#171717] mb-1.5">
                  Project Title (Optional)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Festive Silk Anarkali"
                  className="w-full px-3 py-2 text-sm border border-[#E8E4DC] focus:outline-none focus:border-[#171717]"
                />
              </div>

              {/* 1. Garment Selection */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717] flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5" /> 1. Select Tailoring Garment
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {garments.map((g) => (
                    <button
                      key={g.garmentId}
                      type="button"
                      onClick={() => setSelectedGarmentId(g.garmentId)}
                      className={`p-3 border text-left transition-colors cursor-pointer ${
                        selectedGarmentId === g.garmentId
                          ? 'bg-[#171717] text-white border-[#171717]'
                          : 'bg-[#F7F5EF]/50 text-[#242424] border-[#E8E4DC] hover:border-[#171717]'
                      }`}
                    >
                      <p className="text-xs font-bold">{g.name}</p>
                      <p className={`text-[11px] ${selectedGarmentId === g.garmentId ? 'text-white/80' : 'text-[#777777]'}`}>
                        From ₹{g.basePrice}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Fabric & Colour */}
              <div className="space-y-3 border-t border-[#E8E4DC] pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717] flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5" /> 2. Fabric &amp; Colour Swatch
                </h3>
                <label className="inline-flex items-center gap-2 text-xs text-[#242424] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={customerProvidedFabric}
                    onChange={(e) => setCustomerProvidedFabric(e.target.checked)}
                  />
                  <span>I will provide my own fabric</span>
                </label>
                {!customerProvidedFabric && fabrics.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {fabrics.map((f) => (
                      <button
                        key={f.fabricId}
                        type="button"
                        onClick={() => setSelectedFabricId(f.fabricId)}
                        className={`p-2.5 border text-left text-xs cursor-pointer ${
                          selectedFabricId === f.fabricId
                            ? 'border-[#171717] bg-[#F7F5EF] font-bold'
                            : 'border-[#E8E4DC] bg-white'
                        }`}
                      >
                        <p>{f.name}</p>
                        <p className="text-[11px] text-[#777777]">₹{f.pricePerMetre}/m</p>
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.name}
                      type="button"
                      onClick={() => setSelectedColor(sw)}
                      title={sw.name}
                      className={`w-8 h-8 rounded-[6px] border-2 cursor-pointer transition-transform ${
                        selectedColor.name === sw.name ? 'border-[#171717] scale-110 ring-2 ring-[#C8B88A]' : 'border-[#E8E4DC]'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
              </div>

              {/* 3. Neck, Sleeve & Detailing */}
              <div className="space-y-3 border-t border-[#E8E4DC] pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" /> 3. Neck, Sleeve &amp; Detailing
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#777777] mb-1">Front Neck</label>
                    <select value={frontNeckId} onChange={(e) => setFrontNeckId(e.target.value)} className="w-full px-2.5 py-2 text-xs border border-[#E8E4DC] bg-white">
                      <option value="">Classic Round (Standard)</option>
                      {frontNeckList.map((d) => (
                        <option key={d.designId} value={d.designId}>{d.name} (+₹{d.additionalPrice})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#777777] mb-1">Back Neck</label>
                    <select value={backNeckId} onChange={(e) => setBackNeckId(e.target.value)} className="w-full px-2.5 py-2 text-xs border border-[#E8E4DC] bg-white">
                      <option value="">Classic Round (Standard)</option>
                      {backNeckList.map((d) => (
                        <option key={d.designId} value={d.designId}>{d.name} (+₹{d.additionalPrice})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#777777] mb-1">Sleeve Style</label>
                    <select value={sleeveId} onChange={(e) => setSleeveId(e.target.value)} className="w-full px-2.5 py-2 text-xs border border-[#E8E4DC] bg-white">
                      <option value="">Standard Sleeve</option>
                      {sleeveList.map((d) => (
                        <option key={d.designId} value={d.designId}>{d.name} (+₹{d.additionalPrice})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#777777] mb-1">Sleeve Length</label>
                    <select value={sleeveLength} onChange={(e) => setSleeveLength(e.target.value)} className="w-full px-2.5 py-2 text-xs border border-[#E8E4DC] bg-white">
                      {SLEEVE_LENGTHS.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#777777] mb-1">Border / Piping</label>
                    <select value={borderStyle} onChange={(e) => setBorderStyle(e.target.value)} className="w-full px-2.5 py-2 text-xs border border-[#E8E4DC] bg-white">
                      {BORDER_STYLES.map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#777777] mb-1">Lining</label>
                    <select value={liningOption} onChange={(e) => setLiningOption(e.target.value)} className="w-full px-2.5 py-2 text-xs border border-[#E8E4DC] bg-white">
                      {LINING_OPTIONS.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                </div>

                {works.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {works.map((w) => {
                      const active = selectedWorkIds.includes(w.workId);
                      return (
                        <button
                          key={w.workId}
                          type="button"
                          onClick={() =>
                            setSelectedWorkIds((prev) =>
                              active ? prev.filter((id) => id !== w.workId) : [...prev, w.workId]
                            )
                          }
                          className={`px-3 py-1.5 text-xs border cursor-pointer ${
                            active ? 'bg-[#171717] text-white border-[#171717]' : 'bg-white text-[#242424] border-[#E8E4DC]'
                          }`}
                        >
                          {w.name} (+₹{w.price})
                        </button>
                      );
                    })}
                  </div>
                )}

                <textarea
                  value={designNotes}
                  onChange={(e) => setDesignNotes(e.target.value)}
                  rows={2}
                  placeholder="Optional design or fitting notes for our master tailors..."
                  className="w-full px-3 py-2 text-xs border border-[#E8E4DC] focus:outline-none focus:border-[#171717]"
                />
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E4DC] pt-4">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveDesign}
                  className="px-5 py-2.5 border border-[#171717] text-[#171717] hover:bg-[#F7F5EF] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingId ? 'Update Saved Design' : 'Save Design'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onProceedToTailoring(buildConfig())}
                  className="px-6 py-2.5 bg-[#171717] hover:bg-[#0D0D0D] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Continue to Guided Tailoring</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            {/* Mobile floating View Preview button */}
            <button
              type="button"
              onClick={() => document.getElementById('studio-preview-panel')?.scrollIntoView({ behavior: 'smooth' })}
              className="lg:hidden fixed bottom-6 right-4 z-40 px-4 py-2.5 rounded-[6px] bg-[#171717] text-white text-xs font-bold uppercase tracking-wider shadow-lg cursor-pointer"
            >
              View Preview
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
