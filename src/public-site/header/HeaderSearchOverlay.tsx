import React, { useEffect, useRef } from 'react';
import { Search, X, ArrowRight } from 'lucide-react';
import { MegaCategoryItem, PublicPage, SearchSuggestionsData } from './types';

interface HeaderSearchOverlayProps {
  isOpen: boolean;
  searchQuery: string;
  onChangeQuery: (q: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  suggestLoading: boolean;
  suggestions: SearchSuggestionsData;
  quickCategories: MegaCategoryItem[];
  onSelectCategory: (catName: string) => void;
  onOpenCollection?: (slug: string) => void;
  onOpenProduct?: (productId: string) => void;
  onNavigate: (page: PublicPage) => void;
  onSearch?: (query: string) => void;
}

export const HeaderSearchOverlay: React.FC<HeaderSearchOverlayProps> = ({
  isOpen,
  searchQuery,
  onChangeQuery,
  onSubmit,
  onClose,
  suggestLoading,
  suggestions,
  quickCategories,
  onSelectCategory,
  onOpenCollection,
  onOpenProduct,
  onNavigate,
  onSearch,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const trimmed = searchQuery.trim();
  const hasAnySuggestion =
    suggestions.categories.length > 0 ||
    suggestions.collections.length > 0 ||
    suggestions.products.length > 0 ||
    suggestions.tailoring;

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#2B211E]/45 backdrop-blur-xs flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Search Giriraj City Garments"
      onClick={onClose}
    >
      <div
        className="w-full bg-[#F0EFEB] border-b border-[#D7D1C9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
          {/* Search Form Row */}
          <form
            onSubmit={onSubmit}
            {...({
              toolname: 'search_garments',
              tooldescription:
                'Search Giriraj City Garments sarees, kurthis, gagra sets, anarkalis, and custom tailoring',
            } as any)}
            className="flex items-center gap-3"
          >
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-[#706862] absolute left-4 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => onChangeQuery(e.target.value)}
                placeholder="Search sarees, kurthis, anarkalis, gagra sets..."
                className="w-full min-h-[48px] !pl-11 pr-10 py-3 text-sm sm:text-[15px] bg-white border border-[#C5BEB4] focus:border-[#2B211E] rounded-[8px] text-[#2B211E] placeholder:text-[#706862] focus:outline-none"
              />
              {trimmed && (
                <button
                  type="button"
                  onClick={() => onChangeQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-3 p-1 text-[#706862] hover:text-[#2B211E] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="min-h-[48px] px-5 rounded-[8px] bg-[#2B211E] hover:bg-[#2B211E] text-white text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer shrink-0 transition-colors"
            >
              Search
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close search overlay"
              className="min-w-[44px] min-h-[44px] rounded-[8px] border border-[#D7D1C9] bg-white hover:border-[#2B211E] text-[#2B211E] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Categories (when empty) or Live Suggestions */}
          {trimmed.length < 2 ? (
            <div className="space-y-2.5">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#706862] font-semibold">
                Explore Popular Silhouettes
              </p>
              <div className="flex flex-wrap gap-2">
                {quickCategories.slice(0, 6).map((cat) => (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.name);
                      onClose();
                    }}
                    className="px-3.5 py-2 rounded-[6px] bg-white border border-[#D7D1C9] hover:border-[#2B211E] text-xs font-medium text-[#282321] cursor-pointer transition-colors"
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#D7D1C9] rounded-[12px] overflow-hidden max-h-[60vh] overflow-y-auto divide-y divide-[#D7D1C9]">
              {suggestLoading ? (
                <div className="px-5 py-4 text-xs text-[#706862]">
                  Searching garments &amp; collections...
                </div>
              ) : !hasAnySuggestion ? (
                <div className="px-5 py-5 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[#706862]">
                    No instant matches for &ldquo;{trimmed}&rdquo;. Press Search to browse all styles.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSearch?.(trimmed);
                      onClose();
                    }}
                    className="text-xs font-semibold text-[#2B211E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Search Catalogue</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  {suggestions.categories.length > 0 && (
                    <div className="p-4">
                      <p className="text-[10px] uppercase tracking-[0.18em] text-[#706862] font-semibold mb-2">
                        Categories
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {suggestions.categories.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              onSelectCategory(cat);
                              onClose();
                            }}
                            className="px-3 py-1.5 rounded-[6px] bg-[#E6E3DD] hover:bg-[#2B211E] hover:text-white text-xs font-medium text-[#282321] cursor-pointer transition-colors"
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {suggestions.collections.length > 0 && (
                    <div className="p-4">
                      <p className="text-[10px] uppercase tracking-[0.18em] text-[#706862] font-semibold mb-2">
                        Collections
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {suggestions.collections.map((col) => (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() => {
                              if (onOpenCollection) onOpenCollection(col.slug);
                              else onNavigate('COLLECTIONS');
                              onClose();
                            }}
                            className="px-3 py-1.5 rounded-[6px] bg-[#F0EFEB] hover:bg-[#2B211E] hover:text-white text-xs font-medium text-[#2B211E] cursor-pointer transition-colors"
                          >
                            {col.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {suggestions.products.length > 0 && (
                    <div className="p-3">
                      <p className="px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-[#706862] font-semibold">
                        Matching Styles
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {suggestions.products.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              if (onOpenProduct) onOpenProduct(p.id);
                              else if (onSearch) onSearch(p.name);
                              onClose();
                            }}
                            className="w-full flex items-center gap-3 p-2 rounded-[8px] hover:bg-[#F0EFEB] text-left cursor-pointer transition-colors"
                          >
                            {p.imageUrl ? (
                              <img
                                src={p.imageUrl}
                                alt={p.name}
                                className="w-11 h-14 object-cover object-top rounded-[6px] border border-[#D7D1C9] shrink-0"
                              />
                            ) : (
                              <div className="w-11 h-14 rounded-[6px] bg-[#E6E3DD] border border-[#D7D1C9] shrink-0" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[#2B211E] truncate">{p.name}</p>
                              <p className="text-[11px] text-[#706862]">{p.category}</p>
                            </div>
                            {p.price > 0 && (
                              <span className="luxury-price text-xs font-semibold text-[#2B211E] shrink-0">
                                ₹{p.price.toLocaleString('en-IN')}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {suggestions.tailoring && (
                    <div className="px-4 py-3 bg-[#F0EFEB] flex items-center justify-between">
                      <span className="text-xs text-[#282321]">Looking for custom stitching?</span>
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate('TAILORING');
                          onClose();
                        }}
                        className="text-xs font-semibold text-[#2B211E] hover:underline cursor-pointer"
                      >
                        Book Tailoring &rarr;
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onSearch?.(trimmed);
                      onClose();
                    }}
                    className="w-full px-4 py-3 text-left text-xs font-semibold text-[#2B211E] hover:bg-[#F0EFEB] flex items-center justify-between cursor-pointer"
                  >
                    <span>View all results for &ldquo;{trimmed}&rdquo;</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#C69B45]" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
