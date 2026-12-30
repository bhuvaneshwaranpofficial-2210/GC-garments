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
  | 'FABRICS'
  | 'OFFERS'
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
  { name: 'Gagra Top', sub: 'Festive & Bridal Flair', img: '' },
  { name: 'Skirt Top', sub: 'Graceful Flared Sets', img: '' },
  { name: 'Jean Top', sub: 'Modern Chic Fusion', img: '' },
  { name: 'Kurthi', sub: 'Everyday Elegance', img: '' },
  { name: 'Short Top', sub: 'Contemporary Fit', img: '' },
  { name: 'Long Top', sub: 'Flowing Silhouettes', img: '' },
  { name: 'Anarkali / Frock', sub: 'Royal Floor-Length', img: '' },
  { name: 'Saree', sub: 'Classic Silk & Drape', img: '' },
];
