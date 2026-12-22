import React from 'react';
import { Shield, FileText, Truck, RotateCcw, XCircle, Scissors } from 'lucide-react';

interface PolicyDoc {
  slug: string;
  title: string;
  summary: string;
  icon: React.ReactNode;
  sections: { heading: string; body: string }[];
}

const POLICIES: PolicyDoc[] = [
  {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    summary: 'How Giriraj City Garments protects your contact details, addresses, and personal measurement profiles.',
    icon: <Shield className="w-5 h-5 text-[#111111]" />,
    sections: [
      {
        heading: 'Information We Collect',
        body: 'We collect only the contact information, delivery addresses, garment preferences, and body measurements you provide when placing an order or booking bespoke tailoring.',
      },
      {
        heading: 'Measurement & Order Confidentiality',
        body: 'Your saved measurement profiles and order history are strictly scoped to your authenticated customer account and are never shared with third-party marketers.',
      },
      {
        heading: 'Contact for Privacy Requests',
        body: 'For data updates or account assistance, please reach out via care@girirajcitygarments.com or our Contact page.',
      },
    ],
  },
  {
    slug: 'terms-and-conditions',
    title: 'Terms & Conditions',
    summary: 'Terms governing ready-to-wear orders, custom tailoring quotations, and storefront usage.',
    icon: <FileText className="w-5 h-5 text-[#111111]" />,
    sections: [
      {
        heading: 'Orders & Pricing',
        body: 'All published ready-to-wear prices are displayed in INR (₹) and verified server-side at checkout. Custom tailoring orders are confirmed after quotation review.',
      },
      {
        heading: 'Design & Craftsmanship Variations',
        body: 'Handloom weaves, embroidery placements, and digital design previews may show natural artisanal variations in the finished garment.',
      },
    ],
  },
  {
    slug: 'shipping-policy',
    title: 'Shipping Policy',
    summary: 'Dispatch timelines and store pickup options for ready-to-wear and custom-stitched garments.',
    icon: <Truck className="w-5 h-5 text-[#111111]" />,
    sections: [
      {
        heading: 'Ready-to-Wear vs. Made-to-Order',
        body: 'In-stock ready-to-wear garments are packed after quality inspection. Made-to-order and custom-tailored pieces are dispatched once cutting, stitching, and final QC are completed.',
      },
      {
        heading: 'Order Tracking',
        body: 'Track live fulfilment and tailoring production milestones anytime using your Order ID or Bill Number on our Track Order page.',
      },
    ],
  },
  {
    slug: 'return-and-refund-policy',
    title: 'Return & Refund Policy',
    summary: 'Eligibility for returns, exchanges, and alteration support.',
    icon: <RotateCcw className="w-5 h-5 text-[#111111]" />,
    sections: [
      {
        heading: 'Ready-to-Wear Items',
        body: 'Unworn ready-to-wear garments with original tags intact may be reviewed for exchange or return by contacting our customer care team.',
      },
      {
        heading: 'Custom-Tailored Garments',
        body: 'Because bespoke garments are cut and stitched to your personal measurements, they are eligible for atelier fit adjustments and alterations rather than standard returns.',
      },
    ],
  },
  {
    slug: 'cancellation-policy',
    title: 'Cancellation Policy',
    summary: 'When and how an online or custom tailoring order can be cancelled.',
    icon: <XCircle className="w-5 h-5 text-[#111111]" />,
    sections: [
      {
        heading: 'Before Production or Dispatch',
        body: 'Cancellation requests should be submitted promptly through our Contact page before cutting begins for tailoring orders or before dispatch for ready-to-wear orders.',
      },
    ],
  },
  {
    slug: 'custom-tailoring-policy',
    title: 'Custom Tailoring Policy',
    summary: 'Guidelines for measurements, fabric submission, quotations, and production milestones.',
    icon: <Scissors className="w-5 h-5 text-[#111111]" />,
    sections: [
      {
        heading: 'Measurement Snapshots',
        body: 'Measurements attached to a confirmed tailoring order are locked as an immutable snapshot for that order so future updates to your saved profile never alter active stitching.',
      },
      {
        heading: 'Quotations & Advance Confirmation',
        body: 'Each custom tailoring request receives a transparent itemised quotation covering stitching, lining, and surface work prior to production.',
      },
    ],
  },
];

interface PolicyPageProps {
  policySlug?: string;
  onSelectPolicy: (slug: string) => void;
  onNavigateContact: () => void;
}

export const PolicyPage: React.FC<PolicyPageProps> = ({
  policySlug = 'privacy-policy',
  onSelectPolicy,
  onNavigateContact,
}) => {
  const active = POLICIES.find((p) => p.slug === policySlug) || POLICIES[0];

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
      <div className="border-b border-[#EFE8D8] pb-4 mb-6">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#4A3E2D] mb-1">
          Home / Policies / {active.title}
        </p>
        <div className="flex items-center gap-2.5">
          {active.icon}
          <h1 className="font-luxury-serif text-[26px] sm:text-[32px] text-[#080808]">{active.title}</h1>
        </div>
        <p className="text-[13px] text-[#4A3E2D] mt-1.5">{active.summary}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <aside>
          <nav aria-label="Store Policies" className="space-y-1.5">
            {POLICIES.map((p) => (
              <a
                key={p.slug}
                href={`/policies/${p.slug}`}
                aria-current={p.slug === active.slug ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectPolicy(p.slug);
                }}
                className={`block px-3.5 py-2.5 rounded-[8px] text-xs font-semibold border transition-colors ${
                  p.slug === active.slug
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#080808] border-[#EFE8D8] hover:border-[#111111]'
                }`}
              >
                {p.title}
              </a>
            ))}
          </nav>
        </aside>

        <div className="md:col-span-3 panel-luxury rounded-[14px] border border-[#EFE8D8] p-6 sm:p-8 space-y-6">
          {active.sections.map((sec) => (
            <section key={sec.heading} className="space-y-2">
              <h2 className="font-luxury-serif text-xl text-[#080808]">{sec.heading}</h2>
              <p className="text-sm text-[#4A3E2D] leading-relaxed">{sec.body}</p>
            </section>
          ))}

          <div className="pt-4 border-t border-[#EFE8D8] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#4A3E2D]">Questions about this policy?</p>
            <button
              type="button"
              onClick={onNavigateContact}
              className="px-5 py-2 rounded-[6px] bg-[#111111] text-white text-xs font-semibold cursor-pointer"
            >
              Contact Giriraj City Garments
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
