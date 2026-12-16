
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ChevronLeft, ChevronRight, ArrowLeft } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Badge } from '@astryxdesign/core/Badge';
import { Divider } from '@astryxdesign/core/Divider';
import { Banner } from '@astryxdesign/core/Banner';
import { Spinner } from '@astryxdesign/core/Spinner';
import {
  fetchWeeklyReview,
  saveWeeklyReview
} from '../api/weeklyReviewAPI';

const DATE_FORMAT_OPTIONS = {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC'
};

const DATE_RANGE_END_OPTIONS = {
  ...DATE_FORMAT_OPTIONS,
  year: 'numeric'
};

const WEEKDAY_FORMAT_OPTIONS = {
  weekday: 'narrow',
  timeZone: 'UTC'
};

function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().split('T')[0];
}

/** ISO week number (UTC), for display only */
function isoWeekParts(weekStart) {
  const d = new Date(`${weekStart}T12:00:00.000Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);

  return {
    year: d.getUTCFullYear(),
    week: weekNo
  };
}

function formatRange(start, end) {
  const a = new Date(`${start}T12:00:00.000Z`);
  const b = new Date(`${end}T12:00:00.000Z`);

  return `${a.toLocaleDateString(
    'en-PK',
    DATE_FORMAT_OPTIONS
  )} – ${b.toLocaleDateString('en-PK', DATE_RANGE_END_OPTIONS)}`;
}

const PROMPTS = [
  {
    key: 'wentWell',
    label: 'What went well this week?',
    placeholder: 'Wins, consistency, moments you are proud of…'
  },
  {
    key: 'challenges',
    label: 'What challenges did I face?',
    placeholder: 'Friction, slips, energy, time…'
  },
  {
    key: 'improve',
    label: 'What should I improve next week?',
    placeholder: 'One or two concrete adjustments…'
  },
  {
    key: 'priority',
    label: 'What is my main priority for next week?',
    placeholder: 'The single focus that matters most…'
  }
];

export default function WeeklyReview() {
  const [weekStart, setWeekStart] = useState(null);
  const [weekEnd, setWeekEnd] = useState(null);
  const [overview, setOverview] = useState(null);
  const [form, setForm] = useState({
    wentWell: '',
    challenges: '',
    improve: '',
    priority: '',
    status: 'draft'
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (ws) => {
    setLoading(true);
    setError('');

    try {
      const res = await fetchWeeklyReview(ws || undefined);
      const data = res.data?.data ?? res.data;

      setWeekStart(data.weekStart);
      setWeekEnd(data.weekEnd);
      setOverview(data.overview);

      const r = data.reflection || {};

      setForm({
        wentWell: r.wentWell || '',
        challenges: r.challenges || '',
        improve: r.improve || '',
        priority: r.priority || '',
        status: r.status || 'draft'
      });
    } catch (err) {
      setError(
        err.response?.data?.message || 'Could not load weekly review.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(null);
  }, [load]);

  const shiftWeek = (delta) => {
    if (!weekStart) return;
    load(addDays(weekStart, delta * 7));
  };

  const fieldsComplete = useMemo(() => {
    return PROMPTS.every(
      ({ key }) => String(form[key] || '').trim().length > 0
    );
  }, [form]);

  const weekMeta = useMemo(() => {
    if (!weekStart) return null;
    return isoWeekParts(weekStart);
  }, [weekStart]);

  const handleSave = async (nextStatus) => {
    if (!weekStart) return;

    if (nextStatus === 'completed' && !fieldsComplete) {
      toast.error('Fill all four reflection fields before marking complete.');
      return;
    }

    setSaving(true);

    try {
      const res = await saveWeeklyReview(weekStart, {
        wentWell: form.wentWell,
        challenges: form.challenges,
        improve: form.improve,
        priority: form.priority,
        status: nextStatus
      });

      const data = res.data?.data ?? res.data;
      const r = data.reflection || {};

      setForm((f) => ({
        ...f,
        status: r.status || nextStatus
      }));

      setOverview(data.overview);

      toast.success(
        nextStatus === 'completed' ? 'Review completed' : 'Draft saved'
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !weekStart) {
    return (
      <div className="page-loader">
        <Spinner size="md" label="Loading weekly review" />
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="min-w-0">
        <Banner
          status="error"
          role="alert"
          title={error}
          endContent={
            <Button
              label="Retry"
              variant="secondary"
              size="sm"
              onClick={() => load(weekStart)}
            />
          }
        />
      </div>
    );
  }

  const o = overview || {};
  const comparison = o.comparison;

  return (
    <div className="min-w-0 space-y-6 pb-10">
      <header className="space-y-4">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)] no-underline hover:text-[var(--color-brand-400)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Dashboard
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--color-brand-400)]">
              Weekly review
            </p>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--color-text)] sm:text-3xl">
              Reflect on your week
            </h1>
            {weekStart && weekEnd && weekMeta && (
              <div className="mt-2 space-y-1">
                <p className="text-sm font-semibold text-[var(--color-text)]">
                  {weekMeta.year} · Week {weekMeta.week}
                </p>
                <p className="text-sm text-[var(--color-text-secondary)]">
                  {formatRange(weekStart, weekEnd)}
                </p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Week starts Monday · {weekStart}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <IconButton
              label="Previous week"
              variant="secondary"
              size="sm"
              icon={<ChevronLeft className="h-4 w-4" aria-hidden="true" />}
              onClick={() => shiftWeek(-1)}
            />
            <Button
              label="This week"
              variant="secondary"
              size="sm"
              onClick={() => load(null)}
            />
            <IconButton
              label="Next week"
              variant="secondary"
              size="sm"
              icon={<ChevronRight className="h-4 w-4" aria-hidden="true" />}
              onClick={() => shiftWeek(1)}
            />
          </div>
        </div>

        <Badge
          variant={form.status === 'completed' ? 'success' : 'neutral'}
          label={form.status === 'completed' ? 'Completed' : 'Draft'}
        />
      </header>

      {error && (
        <Banner
          status="error"
          role="alert"
          title={error}
          description="Your reflection remains available; try loading this week again."
          endContent={
            <Button
              label="Retry"
              variant="secondary"
              size="sm"
              onClick={() => load(weekStart)}
            />
          }
        />
      )}

      <Card padding={5}>
        <div className="mb-4">
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            Week overview
          </h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            From your habit logs — not a separate score engine
          </p>
        </div>
        <Divider className="mb-4" />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Days logged', value: o.daysLogged ?? 0, suffix: '/7' },
            { label: 'Consistency', value: `${o.consistencyPct ?? 0}%` },
            { label: 'Avg score', value: o.avgScore ?? '—' },
            { label: 'Good habits done', value: o.goodCompleted ?? 0 }
          ].map((stat) => (
            <Card key={stat.label} variant="muted" padding={4}>
              <p className="text-xs text-[var(--color-text-muted)]">{stat.label}</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[var(--color-text)]">
                {stat.value}
                {stat.suffix && (
                  <span className="text-sm font-normal text-[var(--color-text-muted)]">
                    {stat.suffix}
                  </span>
                )}
              </p>
            </Card>
          ))}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-[var(--color-text-secondary)]">
          Hard moments marked: {o.badMarked ?? 0}
          {o.goodCompletionPct != null
            ? ` · Good completion ${o.goodCompletionPct}%`
            : ''}
          {comparison
            ? ` · vs last week: score ${comparison.avgScoreDelta >= 0 ? '+' : ''}${comparison.avgScoreDelta}, days ${comparison.daysLoggedDelta >= 0 ? '+' : ''}${comparison.daysLoggedDelta}`
            : ''}
        </p>

        {o.daily?.length > 0 && (
          <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
            {o.daily.map((day) => (
              <Card
                key={day.date}
                variant={day.logged ? 'default' : 'muted'}
                padding={2}
                className="text-center"
              >
                <p className="text-[9px] uppercase text-[var(--color-text-muted)] sm:text-[11px]">
                  {new Date(`${day.date}T12:00:00.000Z`).toLocaleDateString(
                    'en',
                    WEEKDAY_FORMAT_OPTIONS
                  )}
                </p>
                <p className="mt-1 text-xs font-semibold text-[var(--color-text)]">
                  {day.netScore ?? '—'}
                </p>
              </Card>
            ))}
          </div>
        )}
      </Card>

      <Card padding={5}>
        <div>
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            Reflection
          </h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Draft can be partial. All four answers are required to mark complete.
          </p>
        </div>
        <Divider className="mb-5 mt-4" />

        <div className="space-y-5">
          {PROMPTS.map(({ key, label, placeholder }) => (
            <div key={key}>
              <label
                htmlFor={`review-${key}`}
                className="mb-1.5 block text-sm font-medium text-[var(--color-text)]"
              >
                {label}
                <span className="text-[var(--color-danger)]"> *</span>
              </label>

              <textarea
                id={`review-${key}`}
                rows={3}
                maxLength={1000}
                value={form[key]}
                onChange={(e) =>
                  setForm((f) => ({ ...f, [key]: e.target.value }))
                }
                placeholder={placeholder}
                className="w-full resize-y rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-3 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] outline-none focus:border-[var(--color-brand-500)] focus:ring-2 focus:ring-[var(--color-brand-500)]/20"
              />
            </div>
          ))}
        </div>

        {!fieldsComplete && (
          <p className="mt-4 text-xs text-[var(--color-text-muted)]">
            Fill all four fields to enable Mark completed.
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button
            label={saving ? 'Saving…' : 'Save draft'}
            variant="secondary"
            size="md"
            isLoading={saving}
            isDisabled={saving}
            onClick={() => handleSave('draft')}
          />
          <Button
            label={saving ? 'Saving…' : 'Mark completed'}
            variant="primary"
            size="md"
            isLoading={saving}
            isDisabled={saving || !fieldsComplete}
            onClick={() => handleSave('completed')}
          />
        </div>
      </Card>
    </div>
  );
}
