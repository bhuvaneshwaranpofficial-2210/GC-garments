import React, { useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { COLLECTION_DEFS } from '../utils/seoConfig';

interface CollectionsDirectoryPageProps {
  onSelectCategory: (category: string) => void;
  onOpenCollection: (slug: string) => void;
  onBookTailoring: () => void;
}

const CATEGORY_IMAGES: Record<string, string> = {
  'Gagra Top': '/assets/fashion/categories/cat-gagra-top.webp',
  'Skirt Top': '/assets/fashion/categories/cat-skirt-top.webp',
  'Jean Top': '/assets/fashion/categories/cat-jean-top.webp',
  Kurthi: '/assets/fashion/categories/cat-kurthi.webp',
  'Short Top': '/assets/fashion/categories/cat-short-top.webp',
  'Long Top': '/assets/fashion/categories/cat-long-top.webp',
  'Anarkali / Frock': '/assets/fashion/categories/cat-anarkali.webp',
  Saree: '/assets/fashion/categories/cat-saree.webp',
};

export const CollectionsDirectoryPage: React.FC<CollectionsDirectoryPageProps> = ({
  onSelectCategory,
  onOpenCollection,
  onBookTailoring,
}) => {
  const [curated, setCurated] = useState<any[]>([]);

  useEffect(() => {
    fetch('/api/public/collections')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data)) setCurated(data);
        else if (Array.isArray(data?.collections)) setCurated(data.collections);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-9">
      <div className="border-b border-[#D7D1C9] pb-4 flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#706862] mb-1">
            Home / Collections
          </p>
          <h1 className="font-luxury-serif text-[26px] sm:text-[34px] lg:text-[38px] leading-tight text-[#282321] tracking-tight">
            Signature Collections
          </h1>
          <p className="text-[13px] text-[#706862] mt-1 max-w-2xl">
            Explore eight foundational Indian women&apos;s fashion silhouettes — crafted as ready-to-wear styles or tailored to your personal measurements.
          </p>
        </div>
        <button
          type="button"
          onClick={onBookTailoring}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[7px] bg-[#2B211E] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#B84F35] transition-colors cursor-pointer shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#C69B45]" />
          <span>Book Custom Tailoring</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
        {COLLECTION_DEFS.map((col) => (
          <a
            key={col.slug}
            href={`/collections/${col.slug}`}
            onClick={(e) => {
              e.preventDefault();
              onSelectCategory(col.category);
            }}
            className="group card-luxury rounded-[12px] border border-[#D7D1C9] hover:border-[#C69B45] transition-all overflow-hidden flex flex-col"
          >
            <div className="aspect-[4/5] bg-[#F0EFEB] overflow-hidden">
              <img
                src={CATEGORY_IMAGES[col.category] || '/assets/fashion/categories/cat-kurthi.webp'}
                alt={col.title}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
              />
            </div>
            <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between space-y-2">
              <div>
                <h2 className="font-luxury-serif text-[18px] text-[#282321]">{col.title}</h2>
                <p className="text-xs text-[#706862] mt-1 leading-relaxed line-clamp-2">{col.description}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#2B211E]">
                <span>Explore {col.category}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </a>
        ))}
      </div>

      {curated.length > 0 && (
        <div className="space-y-6 pt-4 border-t border-[#D7D1C9]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#2B211E] font-semibold">Curated Edits</p>
            <h2 className="font-luxury-serif text-2xl sm:text-3xl text-[#282321] mt-1">Seasonal &amp; Bridal Stories</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {curated.map((c) => (
              <a
                key={c.slug || c.id}
                href={`/collections/${encodeURIComponent(c.slug)}`}
                onClick={(e) => {
                  e.preventDefault();
                  onOpenCollection(c.slug);
                }}
                className="group card-luxury rounded-[12px] border border-[#D7D1C9] hover:border-[#C69B45] p-6 space-y-3 transition-all"
              >
                <h3 className="font-luxury-serif text-xl text-[#282321] group-hover:text-[#2B211E]">{c.name}</h3>
                {c.description && <p className="text-xs text-[#706862] leading-relaxed">{c.description}</p>}
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2B211E]">
                  <span>View Edit</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
