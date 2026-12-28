import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { ThemeToggle } from '../ThemeToggle';
import { useAuthStore } from '../../stores/authStore';

interface LandingNavbarProps {
  isDark?: boolean;
}

export const LandingNavbar: React.FC<LandingNavbarProps> = ({ isDark = false }) => {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 40);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        width: '100%',
        boxSizing: 'border-box',
        overflowX: 'clip',
        transition: 'background-color 0.25s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.25s ease, box-shadow 0.25s ease',
        padding: '12px 18px',
        background: isScrolled
          ? isDark
            ? 'rgba(23, 19, 20, 0.9)'
            : 'rgba(247, 243, 235, 0.9)'
          : 'transparent',
        backdropFilter: isScrolled ? 'blur(16px)' : 'none',
        WebkitBackdropFilter: isScrolled ? 'blur(16px)' : 'none',
        borderBottom: isScrolled ? '1px solid var(--rb-border)' : '1px solid transparent',
        boxShadow: isScrolled ? '0 4px 20px rgba(37, 31, 32, 0.06)' : 'none',
      }}
    >
      <div
        style={{
          maxWidth: '1240px',
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'clamp(8px, 2vw, 16px)',
          boxSizing: 'border-box',
          width: '100%',
        }}
      >
        {/* Brand Logo & Navigation Links */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(8px, 2vw, 32px)', minWidth: 0 }}>
          <BrandLogo variant="compact" height={34} to="/" />

          <nav
            className="editorial-nav-links"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '22px',
              fontSize: '13.5px',
              fontWeight: 500,
              color: 'var(--rb-text-secondary)',
            }}
          >
            <a
              href="#engine"
              style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.15s ease' }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--rb-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--rb-text-secondary)')}
            >
              How It Works
            </a>
            <a
              href="#compare"
              style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.15s ease' }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--rb-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--rb-text-secondary)')}
            >
              Why RewriteBot
            </a>
            <a
              href="#features"
              style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.15s ease' }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--rb-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--rb-text-secondary)')}
            >
              Features
            </a>
            <a
              href="#pricing"
              style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.15s ease' }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--rb-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--rb-text-secondary)')}
            >
              Pricing
            </a>
            <a
              href="#faq"
              style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.15s ease' }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--rb-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--rb-text-secondary)')}
            >
              FAQ
            </a>
            <Link
              to="/tools"
              style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.15s ease', fontWeight: 600 }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--rb-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--rb-text-secondary)')}
            >
              Free Tools
            </Link>
          </nav>
        </div>

        {/* Right Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ThemeToggle showLabel={false} />

          {isAuthenticated ? (
            <button
              onClick={() => navigate('/app')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '8px',
                border: 'none',
                background: 'var(--rb-primary)',
                color: '#F7F3EB',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap',
              }}
            >
              <span>Studio</span>
              <ArrowRight size={13} color="#BAD797" />
            </button>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Link
                to="/login"
                className="hide-on-mobile"
                style={{
                  padding: '7px 10px',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--rb-text)',
                  textDecoration: 'none',
                  borderRadius: '6px',
                  transition: 'background 0.15s ease',
                  whiteSpace: 'nowrap',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--rb-surface-cream)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                Sign In
              </Link>

              <button
                onClick={() => navigate('/app')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  border: '1px solid rgba(247, 243, 235, 0.15)',
                  background: '#670626',
                  color: '#F7F3EB',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px rgba(103, 6, 38, 0.35)',
                  transition: 'all 0.15s ease',
                  whiteSpace: 'nowrap',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#52041e')}
                onMouseLeave={(e) => (e.currentTarget.style.background = '#670626')}
              >
                <span>Launch<span className="hide-on-mobile"> Studio</span> Free</span>
                <ArrowRight size={13} color="#BAD797" />
              </button>
            </div>
          )}

          {/* Mobile Menu Toggle Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="show-on-mobile"
            aria-expanded={mobileMenuOpen}
            style={{
              display: 'none',
              alignItems: 'center',
              justifyContent: 'center',
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              border: '1px solid var(--rb-border)',
              background: 'var(--rb-surface)',
              color: 'var(--rb-text)',
              cursor: 'pointer',
              padding: 0,
            }}
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Dropdown */}
      {mobileMenuOpen && (
        <div
          style={{
            marginTop: '12px',
            padding: '16px',
            background: isDark ? 'rgba(30, 24, 25, 0.98)' : 'rgba(255, 255, 255, 0.98)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            borderRadius: '12px',
            border: '1px solid var(--rb-border)',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.25)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            animation: 'fadeIn 0.2s ease-out',
          }}
        >
          <a
            href="#engine"
            onClick={() => setMobileMenuOpen(false)}
            style={{
              color: 'var(--rb-text)',
              fontSize: '14px',
              fontWeight: 600,
              textDecoration: 'none',
              padding: '8px 12px',
              borderRadius: '6px',
            }}
          >
            How It Works
          </a>
          <a
            href="#compare"
            onClick={() => setMobileMenuOpen(false)}
            style={{
              color: 'var(--rb-text)',
              fontSize: '14px',
              fontWeight: 600,
              textDecoration: 'none',
              padding: '8px 12px',
              borderRadius: '6px',
            }}
          >
            Why RewriteBot
          </a>
          <a
            href="#features"
            onClick={() => setMobileMenuOpen(false)}
            style={{
              color: 'var(--rb-text)',
              fontSize: '14px',
              fontWeight: 600,
              textDecoration: 'none',
              padding: '8px 12px',
              borderRadius: '6px',
            }}
          >
            Features & Capabilities
          </a>
          <a
            href="#pricing"
            onClick={() => setMobileMenuOpen(false)}
            style={{
              color: 'var(--rb-text)',
              fontSize: '14px',
              fontWeight: 600,
              textDecoration: 'none',
              padding: '8px 12px',
              borderRadius: '6px',
            }}
          >
            Pricing & Plans
          </a>
          <a
            href="#faq"
            onClick={() => setMobileMenuOpen(false)}
            style={{
              color: 'var(--rb-text)',
              fontSize: '14px',
              fontWeight: 600,
              textDecoration: 'none',
              padding: '8px 12px',
              borderRadius: '6px',
            }}
          >
            FAQ
          </a>
          <Link
            to="/tools"
            onClick={() => setMobileMenuOpen(false)}
            style={{
              color: 'var(--rb-text)',
              fontSize: '14px',
              fontWeight: 600,
              textDecoration: 'none',
              padding: '8px 12px',
              borderRadius: '6px',
            }}
          >
            Free Writing &amp; PDF Tools
          </Link>

          {!isAuthenticated && (
            <Link
              to="/login"
              onClick={() => setMobileMenuOpen(false)}
              style={{
                color: 'var(--rb-primary)',
                fontSize: '14px',
                fontWeight: 700,
                textDecoration: 'none',
                padding: '8px 12px',
                borderRadius: '6px',
                borderTop: '1px solid var(--rb-border-light)',
                marginTop: '4px',
              }}
            >
              Sign In to Account
            </Link>
          )}
        </div>
      )}
    </header>
  );
};
