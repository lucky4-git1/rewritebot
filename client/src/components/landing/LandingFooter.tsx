import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { UIHubFooter, type FooterColumn } from '@/components/ui/ui-hub-footer';
import { ThemeToggle } from '../ThemeToggle';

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
      { label: 'Supported Models', href: '#models' },
      { label: 'Launch Studio', href: '/app' },
    ],
  },
  {
    label: 'Capabilities',
    links: [
      { label: 'Clause Inversion', href: '/app' },
      { label: 'Glossary Freeze', href: '/app' },
      { label: 'Originality Guard', href: '/app' },
      { label: 'Free Llama 3.3 70B', href: '/providers' },
      { label: 'Local Ollama', href: '/providers' },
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
          <img
            src="/logo-icon-dark.png"
            alt=""
            style={{ width: '24px', height: '24px', objectFit: 'contain', display: 'block' }}
          />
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
      actionsSlot={
        <ThemeToggle
          showLabel
          style={{
            color: 'rgba(221, 230, 255, 0.85)',
            background: 'rgba(12, 18, 40, 0.55)',
            borderColor: 'rgba(186, 204, 245, 0.22)',
            borderRadius: '999px',
            fontSize: '12px',
            padding: '5px 12px',
          }}
        />
      }
    />
  );
};
