import React, { useEffect, useMemo, useState } from 'react';
import { X, Search, Sparkles, Check, ArrowRight, RotateCcw } from 'lucide-react';
import {
  BACK_COMPATIBLE_DESIGNS,
  FRONT_COMPATIBLE_DESIGNS,
  NeckDesignCatalogItem,
  findNeckDesignById,
  formatCatalogueDisplayCode,
  getRecommendedBackDesigns,
} from '../data/neckDesignCatalog';

export interface SelectedCatalogueNeckPair {
  front?: NeckDesignCatalogItem;
  back?: NeckDesignCatalogItem;
}

interface NeckDesignCatalogueModalProps {
  isOpen: boolean;
  garmentLabel: string;
  initialFrontId?: string;
  initialBackId?: string;
  initialTab?: 'FRONT' | 'BACK';
  onClose: () => void;
  onConfirm: (selection: SelectedCatalogueNeckPair) => void;
}

export const NeckDesignCatalogueModal: React.FC<NeckDesignCatalogueModalProps> = ({
  isOpen,
  garmentLabel,
  initialFrontId,
  initialBackId,
  initialTab = 'FRONT',
  onClose,
  onConfirm,
}) => {
  const [activeTab, setActiveTab] = useState<'FRONT' | 'BACK'>(initialTab);
  const [sectionFilter, setSectionFilter] = useState<'ALL' | 'DEDICATED' | 'BOTH'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFrontId, setSelectedFrontId] = useState<string | undefined>(initialFrontId);
  const [selectedBackId, setSelectedBackId] = useState<string | undefined>(initialBackId);
  const [showBackRecommendationPopup, setShowBackRecommendationPopup] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedFrontId(initialFrontId);
    setSelectedBackId(initialBackId);
    setActiveTab(initialTab);
    setSectionFilter('ALL');
    setSearchQuery('');
    setShowBackRecommendationPopup(false);
  }, [isOpen, initialFrontId, initialBackId, initialTab]);

  const selectedFront = useMemo(() => findNeckDesignById(selectedFrontId), [selectedFrontId]);
  const selectedBack = useMemo(() => findNeckDesignById(selectedBackId), [selectedBackId]);

  const backRecommendations = useMemo(
    () => getRecommendedBackDesigns(selectedFrontId, 8),
    [selectedFrontId]
  );

  const recommendedBackIdSet = useMemo(
    () => new Set(backRecommendations.map((r) => r.design.id)),
    [backRecommendations]
  );

  const filteredDesigns = useMemo(() => {
    const source = activeTab === 'FRONT' ? FRONT_COMPATIBLE_DESIGNS : BACK_COMPATIBLE_DESIGNS;
    const q = searchQuery.trim().toLowerCase();

    return source.filter((item) => {
      if (sectionFilter === 'DEDICATED' && item.section !== activeTab) return false;
      if (sectionFilter === 'BOTH' && item.section !== 'FRONT & BACK') return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [activeTab, sectionFilter, searchQuery]);

  if (!isOpen) return null;

  const handleSelectFront = (item: NeckDesignCatalogItem) => {
    setSelectedFrontId(item.id);
    // Automatically pop up Back Design Recommendations when a Front design is chosen
    setShowBackRecommendationPopup(true);
  };

  const handleSelectBack = (item: NeckDesignCatalogItem) => {
    setSelectedBackId(item.id);
    setShowBackRecommendationPopup(false);
  };

  const handleConfirm = () => {
    onConfirm({
      front: selectedFront,
      back: selectedBack,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#080808]/75 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="GCG Neck Design Catalogue Picker"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-6xl max-h-[92vh] bg-white border border-[#B89545] rounded-[12px] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Black Header */}
        <div className="bg-[#111111] text-white px-4 py-3 flex items-center justify-between gap-3 border-b border-[#B89545]/50 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-[0.16em] text-[#D6B66B]">
                GCG Neck Design Catalogue · 168 Designs
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#D6B66B]/20 text-[#F5EBD0] border border-[#D6B66B]/40 truncate">
                {garmentLabel}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-white mt-0.5">
              Choose Front &amp; Back Catalogue Designs
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-[7px] bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Close Catalogue Picker"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Selected Front & Back Live Summary Bar */}
        <div className="bg-[#FFFDF7] border-b border-[#D6B66B]/50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
            {/* Front Slot */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('FRONT');
                setShowBackRecommendationPopup(false);
              }}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-[8px] border text-left transition-all cursor-pointer min-w-[200px] ${
                activeTab === 'FRONT'
                  ? 'border-[#B89545] bg-[#F5EBD0]/70 ring-1 ring-[#D6B66B]'
                  : 'border-[#D6B66B]/40 bg-white hover:border-[#B89545]'
              }`}
            >
              <div className="w-10 h-10 rounded bg-white border border-[#D6B66B]/50 flex items-center justify-center overflow-hidden shrink-0">
                {selectedFront ? (
                  <img
                    src={selectedFront.image}
                    alt={selectedFront.name}
                    className="w-full h-full object-contain p-0.5"
                  />
                ) : (
                  <span className="text-[9px] font-black text-[#8F702E]">FRONT</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-[#8F702E]">
                  1. Front Neck
                </div>
                {selectedFront ? (
                  <div className="text-xs font-extrabold text-[#111111] truncate">
                    {formatCatalogueDisplayCode(selectedFront)} · {selectedFront.name}
                  </div>
                ) : (
                  <div className="text-xs font-semibold text-[#8F702E]">Click to select front</div>
                )}
              </div>
            </button>

            <ArrowRight className="w-4 h-4 text-[#B89545] hidden sm:block shrink-0" />

            {/* Back Slot */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('BACK');
                setShowBackRecommendationPopup(false);
              }}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-[8px] border text-left transition-all cursor-pointer min-w-[200px] ${
                activeTab === 'BACK'
                  ? 'border-[#B89545] bg-[#F5EBD0]/70 ring-1 ring-[#D6B66B]'
                  : 'border-[#D6B66B]/40 bg-white hover:border-[#B89545]'
              }`}
            >
              <div className="w-10 h-10 rounded bg-white border border-[#D6B66B]/50 flex items-center justify-center overflow-hidden shrink-0">
                {selectedBack ? (
                  <img
                    src={selectedBack.image}
                    alt={selectedBack.name}
                    className="w-full h-full object-contain p-0.5"
                  />
                ) : (
                  <span className="text-[9px] font-black text-[#8F702E]">BACK</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-[#8F702E]">
                  2. Back Neck
                </div>
                {selectedBack ? (
                  <div className="text-xs font-extrabold text-[#111111] truncate">
                    {formatCatalogueDisplayCode(selectedBack)} · {selectedBack.name}
                  </div>
                ) : (
                  <div className="text-xs font-semibold text-[#8F702E]">
                    {selectedFront ? 'Pick recommended or browse' : 'Click to select back'}
                  </div>
                )}
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(selectedFront || selectedBack) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedFrontId(undefined);
                  setSelectedBackId(undefined);
                  setShowBackRecommendationPopup(false);
                }}
                className="h-9 px-2.5 rounded-[7px] border border-[#D6B66B] bg-white hover:bg-[#FFFDF7] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                title="Clear Selection"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleConfirm}
              disabled={!selectedFront && !selectedBack}
              className="h-9 px-4 rounded-[7px] bg-[#D6B66B] hover:bg-[#B89545] disabled:opacity-45 disabled:cursor-not-allowed text-[#080808] text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>Apply Selection</span>
            </button>
          </div>
        </div>

        {/* Tabs + Filter + Search Controls */}
        <div className="px-4 py-2.5 bg-white border-b border-[#EFE8D8] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('FRONT');
                setSectionFilter('ALL');
              }}
              className={`h-8 px-3 rounded-[7px] text-xs font-extrabold cursor-pointer transition-colors ${
                activeTab === 'FRONT'
                  ? 'bg-[#111111] text-white'
                  : 'bg-[#FFFDF7] text-[#111111] border border-[#D6B66B]/50 hover:border-[#B89545]'
              }`}
            >
              FRONT ({FRONT_COMPATIBLE_DESIGNS.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('BACK');
                setSectionFilter('ALL');
              }}
              className={`h-8 px-3 rounded-[7px] text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                activeTab === 'BACK'
                  ? 'bg-[#111111] text-white'
                  : 'bg-[#FFFDF7] text-[#111111] border border-[#D6B66B]/50 hover:border-[#B89545]'
              }`}
            >
              <span>BACK ({BACK_COMPATIBLE_DESIGNS.length})</span>
              {selectedFront && !selectedBack && (
                <span className="w-2 h-2 rounded-full bg-[#D6B66B]" />
              )}
            </button>

            <div className="h-5 w-px bg-[#D6B66B]/40 mx-1 hidden sm:block" />

            {/* Sub-filter pills */}
            {(
              [
                { id: 'ALL', label: 'All' },
                { id: 'DEDICATED', label: activeTab === 'FRONT' ? 'Front Only (54)' : 'Back Only (57)' },
                { id: 'BOTH', label: 'Front & Back (57)' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setSectionFilter(pill.id)}
                className={`h-7 px-2.5 rounded-[6px] text-[11px] font-bold cursor-pointer transition-colors ${
                  sectionFilter === pill.id
                    ? 'bg-[#F5EBD0] text-[#111111] border border-[#B89545]'
                    : 'bg-white text-[#8F702E] border border-[#EFE8D8] hover:border-[#D6B66B]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#8F702E] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeTab.toLowerCase()} code or style (e.g. scallop, F022)...`}
              style={{ paddingLeft: '2rem' }}
              className="w-full h-8 pr-2.5 rounded-[7px] border border-[#D6B66B]/70 bg-white text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#B89545]"
            />
          </div>
        </div>

        {/* Scrollable Design Grid */}
        <div className="flex-1 overflow-y-auto p-4 bg-[#FFFDF7] space-y-4">
          {/* Pinned Recommendations Strip on BACK Tab when a Front Design is Selected */}
          {activeTab === 'BACK' && selectedFront && backRecommendations.length > 0 && !searchQuery && (
            <div className="p-3 rounded-[10px] border border-[#B89545] bg-[#F5EBD0]/45 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#8F702E]" />
                  <span className="text-xs font-black uppercase tracking-wider text-[#111111]">
                    Recommended Back Designs for Front {formatCatalogueDisplayCode(selectedFront)} ({selectedFront.name})
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[#8F702E]">
                  Top {backRecommendations.length} Tailor Matches
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2">
                {backRecommendations.map(({ design, reason }) => {
                  const isSel = selectedBackId === design.id;
                  return (
                    <button
                      key={design.id}
                      type="button"
                      onClick={() => handleSelectBack(design)}
                      className={`group rounded-[8px] border p-1.5 bg-white text-left transition-all cursor-pointer flex flex-col ${
                        isSel
                          ? 'border-[#168451] ring-2 ring-[#168451]/40 bg-[#FFFDF7]'
                          : 'border-[#D6B66B] hover:border-[#111111] hover:shadow-sm'
                      }`}
                    >
                      <div className="relative aspect-square w-full bg-white rounded overflow-hidden flex items-center justify-center">
                        <img
                          src={design.image}
                          alt={design.name}
                          loading="lazy"
                          className="w-full h-full object-contain p-1"
                        />
                        {isSel && (
                          <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#168451] text-white flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <div className="mt-1">
                        <div className="text-[11px] font-black text-[#111111] truncate">
                          {formatCatalogueDisplayCode(design)}
                        </div>
                        <div className="text-[10px] font-medium text-[#8F702E] line-clamp-1" title={reason}>
                          {reason}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Main Grid */}
          {filteredDesigns.length === 0 ? (
            <div className="py-12 text-center text-xs font-bold text-[#8F702E]">
              No designs match &ldquo;{searchQuery}&rdquo;. Try searching by code (e.g. F001, B015) or style (scallop, boat, heart, square).
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
              {filteredDesigns.map((item) => {
                const isSelected =
                  activeTab === 'FRONT' ? selectedFrontId === item.id : selectedBackId === item.id;
                const isRecommended = activeTab === 'BACK' && recommendedBackIdSet.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      activeTab === 'FRONT' ? handleSelectFront(item) : handleSelectBack(item)
                    }
                    className={`group rounded-[9px] border p-2 bg-white text-left transition-all cursor-pointer flex flex-col ${
                      isSelected
                        ? 'border-[#111111] ring-2 ring-[#D6B66B] bg-[#FFFDF7]'
                        : 'border-[#EFE8D8] hover:border-[#B89545] hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-black text-[#111111]">
                        {item.code}
                      </span>
                      <span
                        className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded ${
                          item.section === 'FRONT & BACK'
                            ? 'bg-[#F5EBD0] text-[#8F702E] border border-[#D6B66B]/60'
                            : 'bg-[#111111] text-white'
                        }`}
                      >
                        {item.section === 'FRONT & BACK' ? 'F&B' : item.section}
                      </span>
                    </div>

                    <div className="relative aspect-square w-full bg-white rounded overflow-hidden flex items-center justify-center border border-[#FFFDF7]">
                      <img
                        src={item.image}
                        alt={item.name}
                        loading="lazy"
                        className="w-full h-full object-contain p-1 group-hover:scale-[1.03] transition-transform"
                      />
                      {isSelected && (
                        <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#168451] text-white flex items-center justify-center shadow">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      {!isSelected && isRecommended && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#D6B66B] text-[#080808] text-[9px] font-black uppercase">
                          Match
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 text-[11px] font-bold text-[#111111] line-clamp-2 leading-tight" title={item.name}>
                      {item.name}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* INSTANT BACK DESIGN RECOMMENDATION POPUP (triggered right when a Front design is picked) */}
        {showBackRecommendationPopup && selectedFront && backRecommendations.length > 0 && (
          <div
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#080808]/60 p-3 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label="Recommended Back Designs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowBackRecommendationPopup(false);
            }}
          >
            <div className="w-full max-w-4xl bg-white border-2 border-[#B89545] rounded-[12px] shadow-2xl overflow-hidden flex flex-col max-h-[84vh]">
              {/* Popup Header */}
              <div className="bg-[#111111] text-white px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-[7px] bg-white p-1 shrink-0 border border-[#D6B66B]">
                    <img
                      src={selectedFront.image}
                      alt={selectedFront.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#D6B66B]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Front Selected: {formatCatalogueDisplayCode(selectedFront)} — {selectedFront.name}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">
                      Recommended Matching Back Designs
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBackRecommendationPopup(false)}
                  className="w-7 h-7 rounded-[6px] bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Close Recommendations"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 8 Recommended Back Cards */}
              <div className="p-4 bg-[#FFFDF7] overflow-y-auto">
                <p className="text-xs font-semibold text-[#8F702E] mb-3">
                  Select a recommended Back design below for an instant pair, or browse all {BACK_COMPATIBLE_DESIGNS.length} back designs.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {backRecommendations.map(({ design, reason }) => {
                    const isSel = selectedBackId === design.id;
                    return (
                      <button
                        key={design.id}
                        type="button"
                        onClick={() => handleSelectBack(design)}
                        className={`rounded-[9px] border p-2 bg-white text-left transition-all cursor-pointer flex flex-col ${
                          isSel
                            ? 'border-[#168451] ring-2 ring-[#168451]/40'
                            : 'border-[#D6B66B] hover:border-[#111111] hover:shadow-md'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-xs font-black text-[#111111]">
                            {design.code}
                          </span>
                          <span
                            className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded ${
                              design.section === 'FRONT & BACK'
                                ? 'bg-[#F5EBD0] text-[#8F702E]'
                                : 'bg-[#111111] text-white'
                            }`}
                          >
                            {design.section === 'FRONT & BACK' ? 'F&B' : 'BACK'}
                          </span>
                        </div>
                        <div className="aspect-square w-full bg-white rounded flex items-center justify-center overflow-hidden">
                          <img
                            src={design.image}
                            alt={design.name}
                            className="w-full h-full object-contain p-1"
                          />
                        </div>
                        <div className="mt-1.5 text-[11px] font-extrabold text-[#111111] line-clamp-1" title={design.name}>
                          {design.name}
                        </div>
                        <div className="mt-0.5 text-[10px] font-bold text-[#8F702E] line-clamp-1">
                          {reason}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Popup Footer */}
              <div className="px-4 py-2.5 bg-white border-t border-[#EFE8D8] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowBackRecommendationPopup(false)}
                  className="h-8 px-3 rounded-[7px] border border-[#D6B66B] bg-white hover:bg-[#FFFDF7] text-xs font-bold text-[#111111] cursor-pointer"
                >
                  Change Front Design
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowBackRecommendationPopup(false);
                    setActiveTab('BACK');
                    setSectionFilter('ALL');
                  }}
                  className="h-8 px-3.5 rounded-[7px] bg-[#111111] hover:bg-[#080808] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Browse All {BACK_COMPATIBLE_DESIGNS.length} Back Designs</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
