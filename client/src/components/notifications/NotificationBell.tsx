import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CreditCard,
  Megaphone,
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
    preferences,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    fetchPreferences,
    updatePreferences,
  } = useNotificationsStore();

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'feed' | 'prefs'>('feed');
  const [tab, setTab] = useState<'all' | 'alerts' | 'updates'>('all');
  const containerRef = useRef<HTMLDivElement | null>(null);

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
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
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

      {open && (
        <div
          role="dialog"
          aria-label="Notifications center"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: 'min(390px, calc(100vw - 24px))',
            maxHeight: '520px',
            display: 'flex',
            flexDirection: 'column',
            borderRadius: '14px',
            border: '1px solid var(--rb-border)',
            background: 'var(--rb-surface)',
            boxShadow: '0 20px 44px rgba(20, 9, 13, 0.24)',
            zIndex: 1200,
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 14px',
              borderBottom: '1px solid var(--rb-border)',
              background: 'var(--rb-surface-cream)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--rb-text)' }}>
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
                  }}
                >
                  {unreadCount} new
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {view === 'feed' && unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  title="Mark all as read"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    border: '1px solid var(--rb-border)',
                    background: 'var(--rb-surface)',
                    color: 'var(--rb-text-secondary)',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <CheckCheck size={12} />
                  <span>Read all</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setView(view === 'feed' ? 'prefs' : 'feed')}
                title={view === 'feed' ? 'Manage email & alert settings' : 'Back to notifications'}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '28px',
                  height: '28px',
                  borderRadius: '6px',
                  border: '1px solid var(--rb-border)',
                  background: view === 'prefs' ? '#670626' : 'var(--rb-surface)',
                  color: view === 'prefs' ? '#FAF6EF' : 'var(--rb-text)',
                  cursor: 'pointer',
                }}
              >
                <Settings2 size={13} />
              </button>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '28px',
                  height: '28px',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--rb-text-muted)',
                  cursor: 'pointer',
                }}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {view === 'prefs' ? (
            <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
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
                  gap: '4px',
                  padding: '8px 12px',
                  borderBottom: '1px solid var(--rb-border-light)',
                  background: 'var(--rb-surface)',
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
                        padding: '4px 10px',
                        borderRadius: '999px',
                        border: 'none',
                        fontSize: '11.5px',
                        fontWeight: active ? 700 : 500,
                        background: active ? '#670626' : 'var(--rb-surface-cream)',
                        color: active ? '#FAF6EF' : 'var(--rb-text-secondary)',
                        cursor: 'pointer',
                      }}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Feed List */}
              <div style={{ overflowY: 'auto', flex: 1 }}>
                {filteredItems.length === 0 ? (
                  <div style={{ padding: '36px 20px', textAlign: 'center', color: 'var(--rb-text-muted)', fontSize: '13px' }}>
                    You’re all caught up! No notifications in this tab yet.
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
                          padding: '12px 14px',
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
                              marginTop: '8px',
                              padding: '5px 10px',
                              borderRadius: '6px',
                              border: 'none',
                              background: '#670626',
                              color: '#FAF6EF',
                              fontSize: '11.5px',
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
            </>
          )}
        </div>
      )}
    </div>
  );
};
