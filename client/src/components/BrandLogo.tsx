import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useThemeStore } from '../stores/themeStore';

interface BrandLogoProps {
  variant?: 'full' | 'compact' | 'icon';
  height?: number | string;
  clickable?: boolean;
  to?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'compact',
  height = 36,
  clickable = true,
  to = '/',
  className = '',
  style = {},
}) => {
  const navigate = useNavigate();
  const isDark = useThemeStore((state) => state.isDark);

  const fullLogoSrc = isDark ? '/logo-dark.png' : '/logo-light.png';
  const fullLogoWebp = isDark ? '/logo-dark.webp' : '/logo-light.webp';
  const iconLogoSrc = isDark ? '/logo-icon-dark.png' : '/logo-icon.png';
  const iconLogoWebp = isDark ? '/logo-icon-dark.webp' : '/logo-icon.webp';

  const handleClick = (e: React.MouseEvent) => {
    if (clickable) {
      e.preventDefault();
      navigate(to);
    }
  };

  const cursorStyle = clickable ? { cursor: 'pointer' } : {};

  if (variant === 'icon') {
    return (
      <div
        className={`brand-logo-icon ${className}`}
        onClick={handleClick}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          ...cursorStyle,
          ...style,
        }}
        title="RewriteBot"
      >
        <picture>
          <source srcSet={iconLogoWebp} type="image/webp" />
          <img
            src={iconLogoSrc}
            alt="RewriteBot Emblem"
            decoding="async"
            width={typeof height === 'number' ? height : undefined}
            height={typeof height === 'number' ? height : undefined}
            style={{
              height: typeof height === 'number' ? `${height}px` : height,
              width: typeof height === 'number' ? `${height}px` : height,
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </picture>
      </div>
    );
  }

  if (variant === 'full') {
    return (
      <div
        className={`brand-logo-full ${className}`}
        onClick={handleClick}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          ...cursorStyle,
          ...style,
        }}
        title="RewriteBot - Say it better, instantly."
      >
        <picture>
          <source srcSet={fullLogoWebp} type="image/webp" />
          <img
            src={fullLogoSrc}
            alt="RewriteBot - Say it better, instantly."
            decoding="async"
            style={{
              height: typeof height === 'number' ? `${height}px` : height,
              width: 'auto',
              maxWidth: '100%',
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </picture>
      </div>
    );
  }

  // 'compact' variant: Responsive full logo on desktop/tablet, clean icon mark on tight mobile screens
  return (
    <div
      className={`brand-logo-responsive ${className}`}
      onClick={handleClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        ...cursorStyle,
        ...style,
      }}
      title="RewriteBot - Say it better, instantly."
    >
      {/* Desktop & Tablet: Full Brand Lockup */}
      <picture className="hide-on-mobile" style={{ display: 'block' }}>
        <source srcSet={fullLogoWebp} type="image/webp" />
        <img
          src={fullLogoSrc}
          alt="RewriteBot"
          decoding="async"
          style={{
            height: typeof height === 'number' ? `${height}px` : height,
            width: 'auto',
            maxWidth: '220px',
            objectFit: 'contain',
            display: 'block',
          }}
        />
      </picture>
      {/* Mobile: Space-Efficient Circular Arrow 'R' Icon */}
      <picture className="show-on-mobile" style={{ display: 'none' }}>
        <source srcSet={iconLogoWebp} type="image/webp" />
        <img
          src={iconLogoSrc}
          alt="RewriteBot"
          decoding="async"
          width={typeof height === 'number' ? Math.min(Number(height) || 34, 34) : undefined}
          height={typeof height === 'number' ? Math.min(Number(height) || 34, 34) : undefined}
          style={{
            height: typeof height === 'number' ? `${Math.min(Number(height) || 34, 34)}px` : height,
            width: typeof height === 'number' ? `${Math.min(Number(height) || 34, 34)}px` : height,
            objectFit: 'contain',
            display: 'block',
          }}
        />
      </picture>
    </div>
  );
};
