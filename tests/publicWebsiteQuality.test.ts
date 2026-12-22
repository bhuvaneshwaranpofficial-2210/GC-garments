import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Giriraj City Garments — Public Website Quality, Accessibility & Scope Isolation', () => {
  const root = process.cwd();

  it('removes developer placeholder text from ContactPage and exposes clickable tel/mailto links', () => {
    const src = fs.readFileSync(path.join(root, 'src/public-site/InfoPages.tsx'), 'utf-8');
    expect(src).not.toContain('Update verified store address in settings');
    expect(src).toContain('href="tel:+919840000000"');
    expect(src).toContain('href="mailto:care@girirajcitygarments.com"');
    expect(src).toContain('htmlFor="contact-name"');
    expect(src).toContain('htmlFor="contact-phone"');
    expect(src).toContain('htmlFor="bulk-name"');
    expect(src).toContain('name="companyWebsite"');
  });

  it('provides accessible FAQ search, aria-pressed topic filters, and PolicyPage aria-current', () => {
    const infoSrc = fs.readFileSync(path.join(root, 'src/public-site/InfoPages.tsx'), 'utf-8');
    const policySrc = fs.readFileSync(path.join(root, 'src/public-site/PolicyPage.tsx'), 'utf-8');
    expect(infoSrc).toContain('aria-label="Search frequently asked questions"');
    expect(infoSrc).toContain('aria-pressed={faqTopic === t}');
    expect(policySrc).toContain('aria-label="Store Policies"');
    expect(policySrc).toContain("aria-current={p.slug === active.slug ? 'page' : undefined}");
  });

  it('supports reduced-motion and accessible focus-visible scoped strictly to .luxury-root', () => {
    const css = fs.readFileSync(path.join(root, 'src/public-site/luxuryTheme.css'), 'utf-8');
    const hero = fs.readFileSync(path.join(root, 'src/public-site/HomepageHero.tsx'), 'utf-8');
    expect(css).toContain('.luxury-root :where(a, button, input, select, textarea, [tabindex]):focus-visible');
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(hero).toContain("matchMedia('(prefers-reduced-motion: reduce)')");
  });

  it('includes accessible newsletter input and Back-to-Top control in PublicFooter', () => {
    const footer = fs.readFileSync(path.join(root, 'src/public-site/PublicFooter.tsx'), 'utf-8');
    expect(footer).toContain('aria-label="Email address for Giriraj Atelier updates"');
    expect(footer).toContain('aria-label="Back to top"');
  });
});
