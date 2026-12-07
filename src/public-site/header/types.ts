export type PublicPage =
  | 'HOME'
  | 'SHOP'
  | 'COLLECTIONS'
  | 'TAILORING'
  | 'DESIGN_STUDIO'
  | 'TRACKING'
  | 'BULK'
  | 'ABOUT'
  | 'CONTACT'
  | 'FAQ'
  | 'ACCOUNT'
  | 'CART'
  | 'CHECKOUT'
  | 'PRODUCT'
  | 'WISHLIST'
  | 'SEARCH'
  | 'POLICY'
  | 'NOT_FOUND';

export interface MegaCategoryItem {
  name: string;
  sub: string;
  img: string;
}

export interface SearchSuggestionsData {
  products: Array<{ id: string; name: string; category: string; price: number; imageUrl?: string }>;
  categories: string[];
  collections: Array<{ id: string; slug: string; name: string }>;
  tailoring: boolean;
}

export interface PrimaryNavLink {
  id: PublicPage;
  label: string;
  hasDropdown?: boolean;
}

export const MEGA_MENU_CATEGORIES: MegaCategoryItem[] = [
  { name: 'Gagra Top', sub: 'Festive & Bridal Flair', img: '/assets/fashion/categories/cat-gagra-top.webp' },
  { name: 'Skirt Top', sub: 'Graceful Flared Sets', img: '/assets/fashion/categories/cat-skirt-top.webp' },
  { name: 'Jean Top', sub: 'Modern Chic Fusion', img: '/assets/fashion/categories/cat-jean-top.webp' },
  { name: 'Kurthi', sub: 'Everyday Elegance', img: '/assets/fashion/categories/cat-kurthi.webp' },
  { name: 'Short Top', sub: 'Contemporary Fit', img: '/assets/fashion/categories/cat-short-top.webp' },
  { name: 'Long Top', sub: 'Flowing Silhouettes', img: '/assets/fashion/categories/cat-long-top.webp' },
  { name: 'Anarkali / Frock', sub: 'Royal Floor-Length', img: '/assets/fashion/categories/cat-anarkali.webp' },
  { name: 'Saree', sub: 'Classic Silk & Drape', img: '/assets/fashion/categories/cat-saree.webp' },
];
