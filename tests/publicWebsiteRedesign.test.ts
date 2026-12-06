import { describe, it, expect } from 'vitest';
import { parsePublicRoute, PUBLIC_PAGE_PATHS, PUBLIC_SEO_META } from '../src/utils/seoConfig';

describe('Phase 1 — Complete Public Website Routing & Architecture', () => {
  it('resolves all core shopping, category, and plural alias routes cleanly', () => {
    expect(parsePublicRoute('/').page).toBe('HOME');
    expect(parsePublicRoute('/home')).toEqual({ page: 'HOME', redirectTo: '/' });
    expect(parsePublicRoute('/shop').page).toBe('SHOP');
    expect(parsePublicRoute('/collections').page).toBe('COLLECTIONS');
    expect(parsePublicRoute('/collections/kurthi').category).toBe('Kurthi');
    expect(parsePublicRoute('/collections/kurthis')).toEqual({
      page: 'COLLECTIONS',
      collectionSlug: 'kurthi',
      category: 'Kurthi',
    });
    expect(parsePublicRoute('/collections/gagra-tops').category).toBe('Gagra Top');
    expect(parsePublicRoute('/collections/anarkali-frocks').category).toBe('Anarkali / Frock');
    expect(parsePublicRoute('/collections/sarees').category).toBe('Saree');
    expect(parsePublicRoute('/products/crimson-kurthi')).toEqual({
      page: 'PRODUCT',
      productId: 'crimson-kurthi',
    });
    expect(parsePublicRoute('/product/crimson-kurthi')).toEqual({
      page: 'PRODUCT',
      productId: 'crimson-kurthi',
      redirectTo: '/products/crimson-kurthi',
    });
  });

  it('resolves Custom Tailoring and Design Studio sub-routes', () => {
    expect(parsePublicRoute('/custom-tailoring').page).toBe('TAILORING');
    expect(parsePublicRoute('/tailoring')).toEqual({
      page: 'TAILORING',
      redirectTo: '/custom-tailoring',
    });
    expect(parsePublicRoute('/custom-tailoring/measurements')).toEqual({
      page: 'TAILORING',
      tailoringStep: 'measurements',
    });
    expect(parsePublicRoute('/custom-tailoring/review')).toEqual({
      page: 'TAILORING',
      tailoringStep: 'review',
    });
    expect(parsePublicRoute('/design-studio')).toEqual({
      page: 'DESIGN_STUDIO',
      designSection: 'create',
    });
    expect(parsePublicRoute('/design-studio/my-designs')).toEqual({
      page: 'DESIGN_STUDIO',
      designSection: 'my-designs',
    });
    expect(parsePublicRoute('/design-studio/des-101')).toEqual({
      page: 'DESIGN_STUDIO',
      designSection: 'detail',
      designId: 'des-101',
    });
  });

  it('resolves Customer Account, Checkout, Wishlist, Search, Policies, and 404 routes', () => {
    expect(parsePublicRoute('/account')).toEqual({ page: 'ACCOUNT', accountSection: 'profile' });
    expect(parsePublicRoute('/account/orders')).toEqual({ page: 'ACCOUNT', accountSection: 'orders' });
    expect(parsePublicRoute('/account/orders/ORD-123')).toEqual({
      page: 'ACCOUNT',
      accountSection: 'orders',
      orderId: 'ORD-123',
    });
    expect(parsePublicRoute('/account/measurements')).toEqual({
      page: 'ACCOUNT',
      accountSection: 'measurements',
    });
    expect(parsePublicRoute('/account/designs')).toEqual({
      page: 'ACCOUNT',
      accountSection: 'designs',
    });
    expect(parsePublicRoute('/wishlist').page).toBe('WISHLIST');
    expect(parsePublicRoute('/search').page).toBe('SEARCH');
    expect(parsePublicRoute('/checkout/payment')).toEqual({
      page: 'CHECKOUT',
      checkoutStep: 'review',
    });
    expect(parsePublicRoute('/policies/privacy-policy')).toEqual({
      page: 'POLICY',
      policySlug: 'privacy-policy',
    });
    expect(parsePublicRoute('/privacy-policy')).toEqual({
      page: 'POLICY',
      policySlug: 'privacy-policy',
    });
    expect(parsePublicRoute('/terms-and-conditions')).toEqual({
      page: 'POLICY',
      policySlug: 'terms-and-conditions',
    });
    expect(parsePublicRoute('/shipping-policy')).toEqual({
      page: 'POLICY',
      policySlug: 'shipping-policy',
    });
    expect(parsePublicRoute('/return-refund-policy')).toEqual({
      page: 'POLICY',
      policySlug: 'return-and-refund-policy',
    });
    expect(parsePublicRoute('/cancellation-policy')).toEqual({
      page: 'POLICY',
      policySlug: 'cancellation-policy',
    });
    expect(parsePublicRoute('/custom-tailoring-policy')).toEqual({
      page: 'POLICY',
      policySlug: 'custom-tailoring-policy',
    });
    expect(parsePublicRoute('/policies/custom-tailoring-policy')).toEqual({
      page: 'POLICY',
      policySlug: 'custom-tailoring-policy',
    });
    expect(parsePublicRoute('/non-existent-route').page).toBe('NOT_FOUND');
  });

  it('defines SEO metadata and paths for every PublicPage', () => {
    for (const key of Object.keys(PUBLIC_PAGE_PATHS) as Array<keyof typeof PUBLIC_PAGE_PATHS>) {
      expect(PUBLIC_SEO_META[key]).toBeDefined();
      expect(PUBLIC_SEO_META[key].title.length).toBeGreaterThan(5);
    }
    expect(PUBLIC_SEO_META.ACCOUNT.robots).toBe('noindex, nofollow');
    expect(PUBLIC_SEO_META.CART.robots).toBe('noindex, nofollow');
    expect(PUBLIC_SEO_META.CHECKOUT.robots).toBe('noindex, nofollow');
    expect(PUBLIC_SEO_META.SEARCH.robots).toBe('noindex, nofollow');
    expect(PUBLIC_SEO_META.WISHLIST.robots).toBe('noindex, nofollow');
  });
});
