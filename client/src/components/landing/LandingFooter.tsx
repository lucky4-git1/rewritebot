import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { UIHubFooter, type FooterColumn } from '@/components/ui/ui-hub-footer';

interface LandingFooterProps {
  isDark?: boolean;
}

const REWRITEBOT_COLUMNS: FooterColumn[] = [
  {
    label: 'Product',
    links: [
      { label: 'How It Works', href: '#engine' },
      { label: 'Why RewriteBot', href: '#compare' },
      { label: 'Features', href: '#features' },
      { label: 'Pricing & Billing', href: '/billing' },
      { label: 'Launch Studio', href: '/app' },
    ],
  },
  {
    label: 'Capabilities',
    links: [
      { label: 'Free Micro-Tools Hub', href: '/tools' },
      { label: 'Word Counter', href: '/tools/word-counter' },
      { label: 'PDF Merge & Split', href: '/tools/pdf-merge-split' },
      { label: 'Citation Builder', href: '/tools/citation-generator' },
      { label: 'Free Llama 3.3 70B', href: '/providers' },
    ],
  },
  {
    label: 'Resources',
    links: [
      { label: 'FAQ', href: '#faq' },
      { label: 'AI Providers', href: '/providers' },
      { label: 'Sign In', href: '/login' },
      { label: 'Create Account', href: '/register' },
    ],
  },
];

export const LandingFooter: React.FC<LandingFooterProps> = () => {
  return (
    <UIHubFooter
      brand="RewriteBot"
      brandSlot={
        <Link className="vfoot-brand" to="/" aria-label="RewriteBot home">
          <picture>
            <source srcSet="/logo-icon-dark.webp" type="image/webp" />
            <img
              src="/logo-icon-dark.png"
              alt=""
              width={24}
              height={24}
              decoding="async"
              style={{ width: '24px', height: '24px', objectFit: 'contain', display: 'block' }}
            />
          </picture>
          <span>REWRITEBOT</span>
        </Link>
      }
      pitch="Say it better. Instantly. A provider-agnostic AI writing studio engineered with true syntactic restructuring, Glossary Freeze, and originality audits."
      wordmark="REWRITEBOT"
      guideLabel="BYOK • FREE"
      copyright={`© ${new Date().getFullYear()} RewriteBot. Open-source, private & provider-agnostic.`}
      columns={REWRITEBOT_COLUMNS}
      socialLinks={[
        { label: '@rewritebot', href: 'https://instagram.com/rewritebot', external: true },
        { label: 'Launch App', href: '/app', external: false, icon: <ArrowRight size={12} /> },
      ]}
      legalLinks={[
        { label: 'Privacy Preserved', href: '#faq' },
        { label: 'Zero Data Logging', href: '#faq' },
        { label: 'Self-Hostable', href: '#faq' },
      ]}
    />
  );
};
