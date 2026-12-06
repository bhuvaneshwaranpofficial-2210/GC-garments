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
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      <div className="border-b border-[#E5E0D5] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#777777] mb-2">
            Home / Collections
          </p>
          <h1 className="font-luxury-serif text-3xl sm:text-5xl text-[#242424] tracking-tight">
            Signature Collections
          </h1>
          <p className="text-sm text-[#777777] mt-2 max-w-2xl">
            Explore eight foundational Indian women&apos;s fashion silhouettes — crafted as ready-to-wear styles or tailored to your personal measurements.
          </p>
        </div>
        <button
          type="button"
          onClick={onBookTailoring}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#171717] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#0D0D0D] transition-colors cursor-pointer shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#C8B88A]" />
          <span>Book Custom Tailoring</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {COLLECTION_DEFS.map((col) => (
          <a
            key={col.slug}
            href={`/collections/${col.slug}`}
            onClick={(e) => {
              e.preventDefault();
              onSelectCategory(col.category);
            }}
            className="group card-luxury rounded-[12px] border border-[#E5E0D5] hover:border-[#C8B88A] transition-all overflow-hidden flex flex-col"
          >
            <div className="aspect-[3/4] bg-[#F7F5EF] overflow-hidden">
              <img
                src={CATEGORY_IMAGES[col.category] || '/assets/fashion/categories/cat-kurthi.webp'}
                alt={col.title}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
              />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
              <div>
                <h2 className="font-luxury-serif text-xl text-[#242424]">{col.title}</h2>
                <p className="text-xs text-[#777777] mt-1.5 leading-relaxed">{col.description}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#171717]">
                <span>Explore {col.category}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </a>
        ))}
      </div>

      {curated.length > 0 && (
        <div className="space-y-6 pt-4 border-t border-[#E8E4DC]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#171717] font-semibold">Curated Edits</p>
            <h2 className="font-luxury-serif text-2xl sm:text-3xl text-[#242424] mt-1">Seasonal &amp; Bridal Stories</h2>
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
                className="group card-luxury rounded-[12px] border border-[#E5E0D5] hover:border-[#C8B88A] p-6 space-y-3 transition-all"
              >
                <h3 className="font-luxury-serif text-xl text-[#242424] group-hover:text-[#171717]">{c.name}</h3>
                {c.description && <p className="text-xs text-[#777777] leading-relaxed">{c.description}</p>}
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#171717]">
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
