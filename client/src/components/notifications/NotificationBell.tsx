import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  CreditCard,
  Megaphone,
  RotateCcw,
  Settings2,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import type { NotificationCategory, NotificationItem } from '@rewritebot/shared';
import { useNotificationsStore } from '../../stores/notificationsStore';
import { useAuthStore } from '../../stores/authStore';

function timeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getCategoryMeta(cat: NotificationCategory) {
  switch (cat) {
    case 'quota':
      return { label: 'Quota', color: '#dc2626', bg: 'rgba(220, 38, 38, 0.12)', Icon: AlertTriangle };
    case 'billing':
      return { label: 'Billing', color: '#059669', bg: 'rgba(5, 150, 105, 0.12)', Icon: CreditCard };
    case 'offer':
      return { label: 'Offer', color: '#b45309', bg: 'rgba(245, 158, 11, 0.15)', Icon: Tag };
    case 'update':
      return { label: 'Update', color: '#670626', bg: 'rgba(103, 6, 38, 0.12)', Icon: Sparkles };
    default:
      return { label: 'System', color: '#4a662b', bg: 'rgba(186, 215, 151, 0.2)', Icon: Megaphone };
  }
}

export const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const {
    items,
    unreadCount,
    lastCleared,
    preferences,
    fetchNotifications,
    markAsRead,
    undoLastCleared,
    dismissUndo,
    markAllAsRead,
    fetchPreferences,
    updatePreferences,
  } = useNotificationsStore();

  useEffect(() => {
    if (!lastCleared) return;
    const timer = window.setTimeout(() => dismissUndo(), 4500);
    return () => window.clearTimeout(timer);
  }, [lastCleared, dismissUndo]);

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'feed' | 'prefs'>('feed');
  const [tab, setTab] = useState<'all' | 'alerts' | 'updates'>('all');
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!open || !isMobile || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open, isMobile]);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchNotifications();

    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    };
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    }, 60000);

    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [isAuthenticated, fetchNotifications]);

  useEffect(() => {
    if (!open) return;
    if (!preferences) fetchPreferences();

    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inTrigger = containerRef.current?.contains(target);
      const inPanel = panelRef.current?.contains(target);
      if (!inTrigger && !inPanel) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, preferences, fetchPreferences]);

  const filteredItems = useMemo(() => {
    if (tab === 'alerts') {
      return items.filter((n) => n.category === 'quota' || n.category === 'billing' || n.category === 'system');
    }
    if (tab === 'updates') {
      return items.filter((n) => n.category === 'update' || n.category === 'offer');
    }
    return items;
  }, [items, tab]);

  if (!isAuthenticated) return null;

  const handleActionClick = async (item: NotificationItem) => {
    await markAsRead(item.id);
    if (item.ctaUrl) {
      setOpen(false);
      const url = item.ctaUrl.trim();
      if (/^https?:\/\//i.test(url)) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else if (url.startsWith('/') && !url.startsWith('//') && !url.includes('\\')) {
        navigate(url);
      }
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) {
            setView('feed');
            fetchNotifications();
          }
        }}
        aria-label="Notifications"
        aria-expanded={open}
        title="Notifications & Email Preferences"
        style={{
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '36px',
          height: '36px',
          borderRadius: '8px',
          border: '1px solid var(--rb-border)',
          background: open ? 'var(--rb-surface-muted)' : 'var(--rb-surface)',
          color: 'var(--rb-text)',
          cursor: 'pointer',
          padding: 0,
        }}
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '-5px',
              right: '-5px',
              minWidth: '18px',
              height: '18px',
              padding: '0 4px',
              borderRadius: '999px',
              background: '#670626',
              color: '#FAF6EF',
              border: '1.5px solid var(--rb-surface)',
              fontSize: '10px',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1,
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open &&
        (() => {
          const panel = (
            <div
              ref={panelRef}
              role="dialog"
              aria-modal={isMobile ? true : undefined}
              aria-label="Notifications center"
              style={
                isMobile
                  ? {
                      position: 'fixed',
                      left: '10px',
                      right: '10px',
                      bottom: 'max(10px, env(safe-area-inset-bottom))',
                      maxHeight: 'min(82dvh, 620px)',
                      display: 'flex',
                      flexDirection: 'column',
                      borderRadius: '20px',
                      border: '1px solid var(--rb-border)',
                      background: 'var(--rb-surface)',
                      boxShadow: '0 24px 56px rgba(15, 7, 10, 0.36)',
                      zIndex: 1301,
                      overflow: 'hidden',
                    }
                  : {
                      position: 'absolute',
                      top: 'calc(100% + 8px)',
                      right: 0,
                      width: 'min(400px, calc(100vw - 24px))',
                      maxHeight: 'min(540px, calc(100dvh - 88px))',
                      display: 'flex',
                      flexDirection: 'column',
                      borderRadius: '14px',
                      border: '1px solid var(--rb-border)',
                      background: 'var(--rb-surface)',
                      boxShadow: '0 20px 44px rgba(20, 9, 13, 0.24)',
                      zIndex: 1200,
                      overflow: 'hidden',
                    }
              }
            >
              {isMobile && (
                <div
                  aria-hidden
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    paddingTop: '8px',
                    paddingBottom: '2px',
                    background: 'var(--rb-surface-cream)',
                  }}
                >
                  <span
                    style={{
                      width: '36px',
                      height: '4px',
                      borderRadius: '999px',
                      background: 'var(--rb-border)',
                    }}
                  />
                </div>
              )}

              {/* Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: isMobile ? '10px 16px 12px' : '12px 14px',
                  borderBottom: '1px solid var(--rb-border)',
                  background: 'var(--rb-surface-cream)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <span
                    style={{
                      fontSize: isMobile ? '15px' : '13.5px',
                      fontWeight: 700,
                      color: 'var(--rb-text)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {view === 'prefs' ? 'Alert & Email Preferences' : 'Notifications'}
                  </span>
                  {view === 'feed' && unreadCount > 0 && (
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '999px',
                        background: 'var(--rb-primary-light)',
                        color: 'var(--rb-primary)',
                        flexShrink: 0,
                      }}
                    >
                      {unreadCount} new
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  {view === 'feed' && items.length > 0 && (
                    <button
                      type="button"
                      onClick={markAllAsRead}
                      title="Mark all as read and clear inbox"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        height: isMobile ? '34px' : '28px',
                        padding: isMobile ? '0 10px' : '0 8px',
                        borderRadius: '8px',
                        border: '1px solid var(--rb-border)',
                        background: 'var(--rb-surface)',
                        color: 'var(--rb-text-secondary)',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <CheckCheck size={13} />
                      <span>Clear all</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setView(view === 'feed' ? 'prefs' : 'feed')}
                    title={view === 'feed' ? 'Manage email & alert settings' : 'Back to notifications'}
                    aria-label={view === 'feed' ? 'Manage alert settings' : 'Back to notifications'}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: isMobile ? '34px' : '28px',
                      height: isMobile ? '34px' : '28px',
                      borderRadius: '8px',
                      border: '1px solid var(--rb-border)',
                      background: view === 'prefs' ? '#670626' : 'var(--rb-surface)',
                      color: view === 'prefs' ? '#FAF6EF' : 'var(--rb-text)',
                      cursor: 'pointer',
                    }}
                  >
                    <Settings2 size={15} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close notifications"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: isMobile ? '34px' : '28px',
                      height: isMobile ? '34px' : '28px',
                      borderRadius: '8px',
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--rb-text-muted)',
                      cursor: 'pointer',
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {view === 'prefs' ? (
                <div
                  style={{
                    padding: isMobile ? '16px' : '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    overflowY: 'auto',
                    overscrollBehavior: 'contain',
                  }}
                >
              <p style={{ margin: 0, fontSize: '12px', color: 'var(--rb-text-secondary)', lineHeight: 1.5 }}>
                Choose which notifications and automatic emails you receive. Important billing receipts and security alerts stay enabled.
              </p>

              {(
                [
                  {
                    key: 'inAppNotifications',
                    label: 'In-App Bell Alerts',
                    desc: 'Show quota warnings, billing milestones, and release notices in this inbox.',
                  },
                  {
                    key: 'emailQuotaAlerts',
                    label: 'Quota Limit Auto-Emails',
                    desc: 'Email me at 80% usage and when the daily free tier reaches 100%.',
                  },
                  {
                    key: 'emailProductUpdates',
                    label: 'Product Updates',
                    desc: 'New AI models, studio tools, and writing quality improvements.',
                  },
                  {
                    key: 'emailOffers',
                    label: 'Special Offers & Discounts',
                    desc: 'Seasonal plan discounts, bonus credits, and creator promos.',
                  },
                ] as const
              ).map((pref) => {
                const checked = preferences ? preferences[pref.key] : true;
                return (
                  <label
                    key={pref.key}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: '12px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid var(--rb-border)',
                      background: 'var(--rb-surface-cream)',
                      cursor: 'pointer',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--rb-text)' }}>
                        {pref.label}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--rb-text-muted)', marginTop: '2px', lineHeight: 1.4 }}>
                        {pref.desc}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => updatePreferences({ [pref.key]: e.target.checked })}
                      style={{ marginTop: '3px', accentColor: '#670626', width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                  </label>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/campaigns');
                }}
                style={{
                  marginTop: '4px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px dashed var(--rb-border)',
                  background: 'transparent',
                  color: 'var(--rb-text-secondary)',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Owner? Open Bulk Campaigns & Broadcasts →
              </button>
            </div>
          ) : (
            <>
              {/* Filter Tabs */}
              <div
                style={{
                  display: 'flex',
                  gap: '6px',
                  padding: isMobile ? '10px 14px' : '8px 12px',
                  borderBottom: '1px solid var(--rb-border-light)',
                  background: 'var(--rb-surface)',
                  overflowX: 'auto',
                  scrollbarWidth: 'none',
                }}
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'alerts', label: 'Quota & Billing' },
                    { id: 'updates', label: 'Updates & Offers' },
                  ] as const
                ).map((t) => {
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      style={{
                        padding: isMobile ? '6px 12px' : '4px 10px',
                        borderRadius: '999px',
                        border: 'none',
                        fontSize: isMobile ? '12px' : '11.5px',
                        fontWeight: active ? 700 : 500,
                        background: active ? '#670626' : 'var(--rb-surface-cream)',
                        color: active ? '#FAF6EF' : 'var(--rb-text-secondary)',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Feed List */}
              <div style={{ overflowY: 'auto', flex: 1, overscrollBehavior: 'contain' }}>
                {filteredItems.length === 0 ? (
                  <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--rb-text-muted)' }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--rb-text)', marginBottom: '4px' }}>
                      You’re all caught up
                    </div>
                    <div style={{ fontSize: '12px', lineHeight: 1.5 }}>
                      Read alerts clear automatically, and older notices expire after 24–48 hours.
                    </div>
                  </div>
                ) : (
                  filteredItems.map((item) => {
                    const meta = getCategoryMeta(item.category);
                    const Icon = meta.Icon;
                    return (
                      <div
                        key={item.id}
                        onClick={() => markAsRead(item.id)}
                        style={{
                          padding: isMobile ? '14px 16px' : '12px 14px',
                          borderBottom: '1px solid var(--rb-border-light)',
                          background: item.isRead ? 'transparent' : 'var(--rb-surface-cream)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '4px' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '2px 7px',
                              borderRadius: '999px',
                              fontSize: '10px',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              background: meta.bg,
                              color: meta.color,
                            }}
                          >
                            <Icon size={10} />
                            <span>{meta.label}</span>
                          </span>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '10.5px', color: 'var(--rb-text-muted)' }}>
                              {!item.isRead && (
                                <span
                                  style={{
                                    display: 'inline-block',
                                    width: '6px',
                                    height: '6px',
                                    borderRadius: '50%',
                                    background: '#670626',
                                    marginRight: '6px',
                                  }}
                                />
                              )}
                              {timeAgo(item.createdAt)}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                markAsRead(item.id);
                              }}
                              title="Mark read & clear"
                              aria-label="Mark read and clear notification"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: isMobile ? '26px' : '22px',
                                height: isMobile ? '26px' : '22px',
                                borderRadius: '6px',
                                border: '1px solid var(--rb-border)',
                                background: 'var(--rb-surface)',
                                color: 'var(--rb-text-muted)',
                                cursor: 'pointer',
                              }}
                            >
                              <Check size={12} />
                            </button>
                          </div>
                        </div>

                        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--rb-text)', marginBottom: '3px' }}>
                          {item.title}
                        </div>
                        <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.5, color: 'var(--rb-text-secondary)' }}>
                          {item.message}
                        </p>

                        {item.ctaLabel && item.ctaUrl && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleActionClick(item);
                            }}
                            style={{
                              marginTop: '10px',
                              padding: isMobile ? '8px 14px' : '5px 10px',
                              borderRadius: '8px',
                              border: 'none',
                              background: '#670626',
                              color: '#FAF6EF',
                              fontSize: isMobile ? '12.5px' : '11.5px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {item.ctaLabel} →
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {lastCleared && (
                <div
                  style={{
                    padding: '8px 14px',
                    borderTop: '1px solid var(--rb-border)',
                    background: 'var(--rb-surface-cream)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    fontSize: '12px',
                  }}
                >
                  <span style={{ color: 'var(--rb-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    Cleared “{lastCleared.title}”
                  </span>
                  <button
                    type="button"
                    onClick={undoLastCleared}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '4px 9px',
                      borderRadius: '6px',
                      border: '1px solid var(--rb-border)',
                      background: 'var(--rb-surface)',
                      color: 'var(--rb-primary)',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <RotateCcw size={11} />
                    <span>Undo</span>
                  </button>
                </div>
              )}

              <div
                style={{
                  padding: '8px 14px',
                  borderTop: '1px solid var(--rb-border-light)',
                  background: 'var(--rb-surface)',
                  fontSize: '11px',
                  color: 'var(--rb-text-muted)',
                  textAlign: 'center',
                }}
              >
                Auto-clears when read &middot; Quota alerts expire in 24h, updates in 48h
              </div>
            </>
          )}
            </div>
          );

          if (isMobile && typeof document !== 'undefined') {
            return createPortal(
              <>
                <div
                  aria-hidden
                  onClick={() => setOpen(false)}
                  style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(15, 7, 10, 0.52)',
                    backdropFilter: 'blur(4px)',
                    WebkitBackdropFilter: 'blur(4px)',
                    zIndex: 1300,
                  }}
                />
                {panel}
              </>,
              document.body
            );
          }

          return panel;
        })()}
    </div>
  );
};
