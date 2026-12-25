import { useState } from 'react';
import toast from 'react-hot-toast';
import {
  Settings as SettingsIcon,
  Check,
  Moon,
  Sun,
  Download,
  Palette,
  Clock3,
  Smartphone,
  Database,
  Sparkles,
  CircleUserRound
} from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Divider } from '@astryxdesign/core/Divider';
import { Switch } from '@astryxdesign/core/Switch';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { updatePrefs } from '../api/authAPI';
import { exportMyData, exportMyDataJson } from '../api/userAPI';
import { downloadEntriesPdf } from '../utils/exportPdf';
import { downloadBlob } from '../utils/downloadBlob';
import { THEME_PRESETS, THEME_MODES } from '../config/themePresets';
import { enablePush, disablePush } from '../utils/pushClient';
import { WHATS_NEW_STORAGE_KEY } from '../config/whatsNew';

export default function Settings() {
  const { theme, preset, setTheme, setPreset } = useTheme();
  const { user, updateUser } = useAuth();
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  const reminderOn = Boolean(user?.preferences?.dailyReminderEnabled);
  const reminderHour = Number(user?.preferences?.dailyReminderHour ?? 20);
  const activeStatusOn = user?.preferences?.activeStatusEnabled !== false;

  const persist = async (partial, successMsg = 'Saved') => {
    if (!user) return;

    setSaving(true);
    try {
      const res = await updatePrefs(partial);
      const preferences = res.data.preferences || res.data;
      if (updateUser && user) {
        updateUser({ ...user, preferences });
      }
      toast.success(successMsg);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const handleMode = async (mode) => {
    setTheme(mode);
    await persist({ theme: mode }, 'Theme saved');
  };

  const handlePreset = async (id) => {
    setPreset(id);
    await persist({ themePreset: id }, 'Theme saved');
  };

  const handleReminderToggle = async () => {
    await persist(
      { dailyReminderEnabled: !reminderOn },
      !reminderOn ? 'Daily reminder on' : 'Daily reminder off'
    );
  };

  const handleReminderHour = async (hour) => {
    await persist({ dailyReminderHour: Number(hour) }, 'Reminder time saved');
  };

  const handleActiveStatusToggle = async (enabled) => {
    await persist(
      { activeStatusEnabled: enabled },
      enabled ? 'Active status enabled' : 'Active status hidden'
    );
  };

  const handleExport = async (format) => {
    if (!user) {
      toast.error('Please sign in to export data');
      return;
    }

    setExporting(true);
    try {
      const res = await exportMyData(format);
      const disposition = res.headers['content-disposition'] || '';
      const match = disposition.match(/filename="?([^"]+)"?/i);
      const filename =
        match?.[1] ||
        `life-tracker-export.${format === 'csv' ? 'csv' : 'json'}`;

      downloadBlob(res.data, filename);
      toast.success(`${format.toUpperCase()} downloaded`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    if (!user) {
      toast.error('Please sign in to export data');
      return;
    }

    setExporting(true);
    try {
      const res = await exportMyDataJson();
      const payload = res.data?.data ?? res.data;
      downloadEntriesPdf({
        userName: user?.name,
        payload
      });
      toast.success('PDF downloaded');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'PDF export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleShowWhatsNew = () => {
    try {
      localStorage.removeItem(WHATS_NEW_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    window.location.reload();
  };

  const handleEnablePush = async () => {
    setPushBusy(true);
    try {
      await enablePush();
      toast.success('Push notifications enabled');
    } catch (err) {
      toast.error(err?.message || 'Could not enable push');
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    try {
      await disablePush();
      toast.success('Push notifications disabled');
    } catch (err) {
      toast.error(err?.message || 'Could not disable push');
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <div className="min-w-0 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 text-[var(--color-brand-400)]">
            <SettingsIcon className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider">Preferences</span>
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--color-text)] sm:text-3xl">
            Settings
          </h1>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-text-muted)]">
            Shape your experience, manage reminders, and take your data with you.
          </p>
        </div>
        <Badge
          variant="neutral"
          label={user ? 'Synced to your account' : 'Preferences'}
        />
      </header>

      <Card padding={5}>
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-500)]/12">
            <Palette className="h-4 w-4 text-[var(--color-brand-400)]" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text)]">Appearance</h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">Make LifeTracker feel like yours.</p>
          </div>
        </div>
        <Divider className="mb-5" />

        <div className="mb-5">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            Color mode
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {THEME_MODES.map((m) => {
              const active = theme === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  disabled={saving}
                  onClick={() => handleMode(m.id)}
                  className={`flex min-h-14 items-center gap-3 rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${active
                    ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-600)]/15 text-[var(--color-text)]'
                    : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)]'
                    }`}
                >
                  {m.id === 'dark'
                    ? <Moon className="h-5 w-5" aria-hidden="true" />
                    : <Sun className="h-5 w-5" aria-hidden="true" />}
                  <span className="font-medium">{m.label}</span>
                  {active && <Check className="ml-auto h-4 w-4 text-[var(--color-brand-400)]" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>

        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
          Accent color
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {THEME_PRESETS.map((p) => {
            const active = preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                disabled={saving}
                onClick={() => handlePreset(p.id)}
                className={`flex min-h-16 items-start gap-3 rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${active
                  ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-600)]/10'
                  : 'border-[var(--color-border)] hover:border-[var(--color-border-hover)]'
                  }`}
              >
                <span
                  className="mt-0.5 h-8 w-8 shrink-0 rounded-full border border-black/10 shadow-sm"
                  style={{ background: p.swatch }}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-[var(--color-text)]">{p.label}</span>
                  <span className="block text-xs text-[var(--color-text-muted)]">{p.description}</span>
                </span>
                {active && <Check className="h-4 w-4 shrink-0 text-[var(--color-brand-400)]" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </Card>

      <Card padding={5}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-500)]/12">
              <CircleUserRound className="h-4 w-4 text-[var(--color-brand-400)]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--color-text)]">Active status</h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                Show an active dot on your avatar while you are signed in. You can turn it off any time.
              </p>
            </div>
          </div>
          <Switch
            label="Show active status"
            value={activeStatusOn}
            isDisabled={!user || saving}
            onChange={handleActiveStatusToggle}
          />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card padding={5}>
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-500)]/12">
              <Clock3 className="h-4 w-4 text-[var(--color-brand-400)]" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)]">Daily log reminder</h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">A gentle nudge to keep your momentum.</p>
            </div>
          </div>
          <Divider className="mb-4" />
          <p className="mb-4 text-xs leading-relaxed text-[var(--color-text-muted)]">
            Email once a day if you have not logged yet. Uses your account timezone (
            {user?.timezone || 'Asia/Karachi'}). Requires verified email.
          </p>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] px-4 py-3">
            <span className="text-sm font-medium text-[var(--color-text)]">Enable daily reminder</span>
            <input
              type="checkbox"
              checked={reminderOn}
              disabled={saving || !user}
              onChange={handleReminderToggle}
              className="h-4 w-4 rounded accent-[var(--color-brand-500)]"
            />
          </label>

          {reminderOn && (
            <div className="mt-4">
              <label
                htmlFor="reminder-hour"
                className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]"
              >
                Preferred local time
              </label>
              <select
                id="reminder-hour"
                value={reminderHour}
                disabled={saving}
                onChange={(e) => handleReminderHour(e.target.value)}
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-text)]"
              >
                {Array.from({ length: 24 }, (_, h) => {
                  const hour12 = h % 12 === 0 ? 12 : h % 12;
                  const period = h < 12 ? 'AM' : 'PM';
                  return (
                    <option key={h} value={h}>
                      {hour12}:00 {period}
                    </option>
                  );
                })}
              </select>
              <p className="mt-2 text-[11px] text-[var(--color-text-muted)]">
                Uses your account timezone ({user?.timezone || 'Asia/Karachi'}).
              </p>
            </div>
          )}
        </Card>

        <Card padding={5}>
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-500)]/12">
              <Smartphone className="h-4 w-4 text-[var(--color-brand-400)]" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)]">Push notifications</h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">Browser alerts for log reminders.</p>
            </div>
          </div>
          <Divider className="mb-4" />
          <p className="mb-5 text-xs leading-relaxed text-[var(--color-text-muted)]">
            Works best when the app is installed (PWA).
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              label={pushBusy ? 'Please wait…' : 'Enable push'}
              variant="primary"
              size="md"
              disabled={pushBusy || !user}
              onClick={handleEnablePush}
            />
            <Button
              label="Disable"
              variant="secondary"
              size="md"
              disabled={pushBusy || !user}
              onClick={handleDisablePush}
            />
          </div>
        </Card>
      </div>

      <Card padding={5}>
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-500)]/12">
            <Database className="h-4 w-4 text-[var(--color-brand-400)]" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text)]">Your data</h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">Download a copy of your habit logs, on demand.</p>
          </div>
        </div>
        <Divider className="mb-4" />
        <div className="flex flex-wrap gap-2">
          <Button
            label={exporting ? 'Preparing…' : 'Download JSON'}
            variant="secondary"
            size="md"
            icon={<Download className="h-4 w-4" aria-hidden="true" />}
            disabled={exporting || !user}
            onClick={() => handleExport('json')}
          />
          <Button
            label={exporting ? 'Preparing…' : 'Download CSV'}
            variant="primary"
            size="md"
            icon={<Download className="h-4 w-4" aria-hidden="true" />}
            disabled={exporting || !user}
            onClick={() => handleExport('csv')}
          />
          <Button
            label={exporting ? 'Preparing…' : 'Download PDF'}
            variant="secondary"
            size="md"
            icon={<Download className="h-4 w-4" aria-hidden="true" />}
            disabled={exporting || !user}
            onClick={handleExportPdf}
          />
        </div>
      </Card>

      <Card padding={5}>
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-500)]/12">
            <Sparkles className="h-4 w-4 text-[var(--color-brand-400)]" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text)]">What&apos;s new</h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">Revisit the latest product updates.</p>
          </div>
        </div>
        <Divider className="mb-4" />
        <Button
          label="Show what's new"
          variant="secondary"
          size="md"
          onClick={handleShowWhatsNew}
        />
      </Card>
    </div>
  );
}