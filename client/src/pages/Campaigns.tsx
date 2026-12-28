import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  KeyRound,
  Mail,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import type { BroadcastCampaignRequest, BroadcastCampaignResponse } from '@rewritebot/shared';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { NotificationBell } from '../components/notifications/NotificationBell';
import { notificationsService, type AdminCheckResponse } from '../services/notifications.service';
import { useThemeStore } from '../stores/themeStore';
import { apiClient } from '../services/api';

export function Campaigns() {
  const navigate = useNavigate();
  const isDark = useThemeStore((s) => s.isDark);

  const [adminKey, setAdminKey] = useState<string>(() => sessionStorage.getItem('rb_admin_key') || '');
  const [adminCheck, setAdminCheck] = useState<AdminCheckResponse | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [category, setCategory] = useState<BroadcastCampaignRequest['category']>('offer');
  const [audience, setAudience] = useState<BroadcastCampaignRequest['audience']>('all');
  const [sendInApp, setSendInApp] = useState(true);
  const [sendEmail, setSendEmail] = useState(true);
  const [badgeText, setBadgeText] = useState('LIMITED OFFER');
  const [title, setTitle] = useState('Creator Pro — 500 Daily Llama 3.3 70B Rewrites');
  const [message, setMessage] = useState(
    'Skip daily caps and unlock concurrent multi-mode comparison, Unlimited Originality Guard, and priority inference.\n\nUpgrade directly in Billing with instant Razorpay activation.'
  );
  const [ctaLabel, setCtaLabel] = useState('View Plans & Upgrade');
  const [ctaUrl, setCtaUrl] = useState('/billing?plan=pro');

  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<BroadcastCampaignResponse | null>(null);

  const verifyAdmin = async (keyToUse?: string) => {
    setCheckingAuth(true);
    setError('');
    try {
      const res = await notificationsService.checkAdminAccess(keyToUse);
      setAdminCheck(res);
    } catch (err) {
      setError(apiClient.handleError(err));
    } finally {
      setCheckingAuth(false);
    }
  };

  useEffect(() => {
    verifyAdmin(adminKey || undefined);
  }, []);

  const handleUnlock = (e: FormEvent) => {
    e.preventDefault();
    if (adminKey.trim()) {
      sessionStorage.setItem('rb_admin_key', adminKey.trim());
    }
    verifyAdmin(adminKey.trim());
  };

  const handleSendCampaign = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);

    if (!sendInApp && !sendEmail) {
      setError('Please select at least one delivery channel (In-App Bell or Bulk Auto-Email).');
      return;
    }

    try {
      setSending(true);
      const res = await notificationsService.broadcastCampaign(
        {
          category,
          audience,
          channels: { inApp: sendInApp, email: sendEmail },
          badgeText: badgeText.trim() || undefined,
          title: title.trim(),
          message: message.trim(),
          ctaLabel: ctaLabel.trim() || undefined,
          ctaUrl: ctaUrl.trim() || undefined,
        },
        adminKey.trim() || undefined
      );
      setResult(res);
    } catch (err) {
      setError(apiClient.handleError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--rb-background)',
        color: 'var(--rb-text)',
        overflowX: 'clip',
        fontFamily: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          background: isDark ? 'rgba(23, 19, 20, 0.9)' : 'rgba(247, 243, 235, 0.9)',
          backdropFilter: 'blur(14px)',
          borderBottom: '1px solid var(--rb-border)',
          padding: '12px 20px',
        }}
      >
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo variant="compact" height={32} to="/app" />
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-solid border-[var(--rb-border)] bg-[var(--rb-surface)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--rb-text)]"
            >
              <ArrowLeft size={14} />
              <span>Studio</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell />
            <ThemeToggle showLabel={false} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-4 py-10">
        <div className="mb-8">
          <div className="editorial-eyebrow-badge mb-3">
            <span>ADMIN BROADCAST & AUTO-MAILER</span>
          </div>
          <h1 className="editorial-headline m-0 text-[clamp(28px,4vw,42px)] font-bold text-[var(--rb-text)]">
            Bulk Product Updates, Offers & Alerts
          </h1>
          <p className="mt-2 max-w-[680px] text-[15px] text-[var(--rb-text-secondary)]">
            Send announcements, seasonal discount offers, or system notices in bulk across In-App Notifications and Auto-Email in batches, automatically honoring user opt-out preferences.
          </p>
        </div>

        {!checkingAuth && adminCheck && !adminCheck.authorized && (
          <div className="mb-8 rounded-2xl border border-solid border-[var(--rb-border)] bg-[var(--rb-surface)] p-6 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-[#670626] dark:text-[#e27293]">
              <ShieldAlert size={18} />
              <span className="text-[15px] font-bold">Admin Unlock Required</span>
            </div>
            <p className="mb-4 text-[13.5px] text-[var(--rb-text-secondary)]">
              {!adminCheck.hasConfiguredAdminAuth
                ? 'Set ADMIN_EMAILS (comma-separated owner emails) or ADMIN_API_KEY in your server environment variables to authorize bulk campaigns.'
                : 'Enter your server ADMIN_API_KEY below (or sign in with an account listed in ADMIN_EMAILS) to send bulk broadcasts.'}
            </p>
            <form onSubmit={handleUnlock} className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--rb-text-muted)]" />
                <input
                  type="password"
                  value={adminKey}
                  onChange={(e) => setAdminKey(e.target.value)}
                  placeholder="Enter ADMIN_API_KEY..."
                  className="w-full rounded-lg border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] py-2.5 pl-9 pr-3 text-[13.5px] text-[var(--rb-text)]"
                />
              </div>
              <button
                type="submit"
                className="cursor-pointer rounded-lg border-0 bg-[#670626] px-5 py-2.5 text-[13.5px] font-bold text-[#FAF6EF]"
              >
                Unlock Broadcaster
              </button>
            </form>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          {/* Composer Form */}
          <form
            onSubmit={handleSendCampaign}
            className="flex flex-col gap-5 rounded-2xl border border-solid border-[var(--rb-border)] bg-[var(--rb-surface)] p-6 shadow-sm"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12px] font-bold uppercase tracking-wider text-[var(--rb-text-muted)]">
                  Campaign Category
                </label>
                <select
                  value={category}
                  onChange={(e) => {
                    const next = e.target.value as BroadcastCampaignRequest['category'];
                    setCategory(next);
                    if (next === 'offer') setBadgeText('LIMITED OFFER');
                    else if (next === 'update') setBadgeText('NEW UPDATE');
                    else setBadgeText('SYSTEM NOTICE');
                  }}
                  className="w-full rounded-lg border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] px-3 py-2 text-[13.5px] font-semibold text-[var(--rb-text)]"
                >
                  <option value="offer">Promotional Offer / Discount</option>
                  <option value="update">Product Update / New Feature</option>
                  <option value="system">System Alert / Announcement</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-bold uppercase tracking-wider text-[var(--rb-text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Users size={12} /> Target Audience (Bulk)
                  </span>
                </label>
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as BroadcastCampaignRequest['audience'])}
                  className="w-full rounded-lg border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] px-3 py-2 text-[13.5px] font-semibold text-[var(--rb-text)]"
                >
                  <option value="all">All Users</option>
                  <option value="free">Starter Free Users Only</option>
                  <option value="paid">Paid Plan Users (Pro & Studio)</option>
                </select>
              </div>
            </div>

            {/* Channel Selection */}
            <div className="flex flex-wrap gap-3">
              <label className="flex flex-1 min-w-[200px] cursor-pointer items-center gap-2.5 rounded-xl border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] px-4 py-3">
                <input
                  type="checkbox"
                  checked={sendInApp}
                  onChange={(e) => setSendInApp(e.target.checked)}
                  style={{ accentColor: '#670626', width: '16px', height: '16px' }}
                />
                <Bell size={16} className="text-[#670626] dark:text-[#e27293]" />
                <div>
                  <div className="text-[13px] font-bold text-[var(--rb-text)]">In-App Notification</div>
                  <div className="text-[11px] text-[var(--rb-text-muted)]">Delivers to Studio bell inbox</div>
                </div>
              </label>

              <label className="flex flex-1 min-w-[200px] cursor-pointer items-center gap-2.5 rounded-xl border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] px-4 py-3">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  style={{ accentColor: '#670626', width: '16px', height: '16px' }}
                />
                <Mail size={16} className="text-[#670626] dark:text-[#e27293]" />
                <div>
                  <div className="text-[13px] font-bold text-[var(--rb-text)]">Bulk Auto-Email</div>
                  <div className="text-[11px] text-[var(--rb-text-muted)]">Respects opt-in + unsubscribe link</div>
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12px] font-bold uppercase tracking-wider text-[var(--rb-text-muted)]">
                  Badge Tag (Optional)
                </label>
                <input
                  type="text"
                  value={badgeText}
                  maxLength={40}
                  onChange={(e) => setBadgeText(e.target.value)}
                  className="w-full rounded-lg border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] px-3 py-2 text-[13.5px] text-[var(--rb-text)]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-bold uppercase tracking-wider text-[var(--rb-text-muted)]">
                  Button Label
                </label>
                <input
                  type="text"
                  value={ctaLabel}
                  maxLength={60}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  className="w-full rounded-lg border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] px-3 py-2 text-[13.5px] text-[var(--rb-text)]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-bold uppercase tracking-wider text-[var(--rb-text-muted)]">
                Headline / Email Subject
              </label>
              <input
                type="text"
                required
                value={title}
                maxLength={160}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] px-3 py-2.5 text-[14px] font-semibold text-[var(--rb-text)]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-bold uppercase tracking-wider text-[var(--rb-text-muted)]">
                Message Body
              </label>
              <textarea
                required
                rows={4}
                value={message}
                maxLength={4000}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-lg border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] px-3 py-2.5 text-[13.5px] leading-relaxed text-[var(--rb-text)]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-bold uppercase tracking-wider text-[var(--rb-text-muted)]">
                Button Link (/billing, /app, /providers, or https://...)
              </label>
              <input
                type="text"
                value={ctaUrl}
                maxLength={300}
                onChange={(e) => setCtaUrl(e.target.value)}
                className="w-full rounded-lg border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] px-3 py-2 text-[13px] font-mono text-[var(--rb-text)]"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-solid border-red-500/35 bg-red-500/10 px-4 py-3 text-[13px] font-medium text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            {result && (
              <div className="rounded-xl border border-solid border-emerald-500/35 bg-emerald-500/10 p-4 text-[13px] text-emerald-800 dark:text-emerald-200">
                <div className="mb-2 flex items-center gap-2 font-bold">
                  <CheckCircle2 size={16} />
                  <span>Bulk Campaign Dispatched</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[12.5px] sm:grid-cols-3">
                  <div>Matched Users: <strong>{result.totalMatched}</strong></div>
                  <div>In-App Sent: <strong>{result.inAppCreated}</strong></div>
                  <div>Emails Sent: <strong>{result.emailsSent}</strong></div>
                  <div>Opted-Out Skipped: <strong>{result.emailsSkippedOptOut}</strong></div>
                  <div>Email Failed: <strong>{result.emailsFailed}</strong></div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={sending || (adminCheck !== null && !adminCheck.authorized)}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border-0 bg-[#670626] px-6 py-3.5 text-[14.5px] font-bold text-[#FAF6EF] shadow-lg transition-all hover:bg-[#52041e] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Send size={16} color="#BAD797" />
              <span>{sending ? 'Dispatching Bulk Campaign...' : 'Send Bulk Campaign Now'}</span>
            </button>
          </form>

          {/* Live Email & In-App Preview */}
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-solid border-[var(--rb-border)] bg-[var(--rb-surface)] p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-[var(--rb-text-muted)]">
                <Sparkles size={13} className="text-[var(--rb-primary)]" />
                <span>Live Auto-Email Preview</span>
              </div>

              <div className="overflow-hidden rounded-xl border border-solid border-[#E0D7CB] bg-white text-[#251F20]">
                <div className="bg-[#670626] px-5 py-4 text-[#FAF6EF]">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-[#BAD797]">
                    REWRITEBOT · {(badgeText || category).toUpperCase()}
                  </div>
                  <div className="text-[18px] font-bold leading-snug">{title || 'Headline'}</div>
                </div>
                <div className="p-5 text-[13px] leading-relaxed">
                  <p className="mt-0 mb-2 text-[#5a5052]">Hi <strong>Writer</strong>,</p>
                  <p className="whitespace-pre-line text-[#251F20]">{message || 'Your message body...'}</p>
                  {ctaLabel && (
                    <span className="mt-3 inline-block rounded-lg bg-[#670626] px-4 py-2 text-[12.5px] font-bold text-[#FAF6EF]">
                      {ctaLabel} →
                    </span>
                  )}
                  <div className="mt-4 border-t border-solid border-[#ECE5DB] pt-3 text-[11px] text-[#8c8082]">
                    One-click unsubscribe link included automatically.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
