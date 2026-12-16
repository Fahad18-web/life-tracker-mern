import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  RefreshCw,
  Plus,
  Trash2,
  ArrowRight,
  Ban,
  CheckCircle2,
  Sparkles,
  Route,
  Pencil
} from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Badge } from '@astryxdesign/core/Badge';
import { Divider } from '@astryxdesign/core/Divider';
import { Spinner } from '@astryxdesign/core/Spinner';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import {
  fetchPairs,
  createPair,
  deletePair,
  updatePairRules,
  updatePairPlan
} from '../api/habitReplacementAPI';
import { fetchCustomHabits } from '../api/customHabitsAPI';
import ReplacementPlanFields from '../components/ReplacementPlanFields';
import {
  cleanPlanInput,
  describePlan,
  getSuggestedCues,
  planChanged,
  validatePlan
} from '../utils/replacementPlan';

const DEFAULT_BAD = [
  { key: 'social', label: 'Social Media', emoji: '📱' },
  { key: 'procrastination', label: 'Procrastination', emoji: '⏰' },
  { key: 'junk', label: 'Junk Food', emoji: '🍔' },
  { key: 'late', label: 'Sleeping Late', emoji: '🌙' },
  { key: 'fajr', label: 'Missing Fajr', emoji: '🕌' }
];

const DEFAULT_GOOD = [
  { key: 'morning', label: 'Morning Routine', emoji: '🌅' },
  { key: 'exercise', label: 'Exercise', emoji: '🏃' },
  { key: 'reading', label: 'Quran & Reading', emoji: '📖' },
  { key: 'prayer', label: 'Daily Prayer', emoji: '🤲' },
  { key: 'coding', label: 'Coding', emoji: '💻' },
  { key: 'sleep', label: 'Quality Sleep', emoji: '😴' },
  { key: 'diet', label: 'Healthy Diet', emoji: '🥗' },
  { key: 'hydration', label: 'Hydration', emoji: '💧' }
];

const WINDOW_OPTIONS = [7, 14, 21, 30];

const rateColor = (r) => {
  if (r == null) return 'var(--color-text-muted)';
  return r >= 70
    ? 'var(--color-success)'
    : r >= 45
      ? 'var(--color-warning)'
      : 'var(--color-danger)';
};

const DOT_COLORS = {
  success: 'var(--color-success)',
  partial: 'var(--color-warning)',
  failed: 'var(--color-danger)',
  unlogged: 'var(--color-border)',
  skip: 'var(--color-border)'
};

export default function HabitReplacementPage() {
  const [pairs, setPairs] = useState([]);
  const [customHabits, setCustomHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [selectedBad, setSelectedBad] = useState('');
  const [selectedGood, setSelectedGood] = useState('');
  const [windowDays, setWindowDays] = useState(7);
  const [requireBoth, setRequireBoth] = useState(true);
  const [rulesSavingId, setRulesSavingId] = useState(null);
  const [newPlan, setNewPlan] = useState({ cue: '', action: '' });
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [planDraft, setPlanDraft] = useState({ cue: '', action: '' });
  const [planSavingId, setPlanSavingId] = useState(null);

  const badOptions = [
    ...DEFAULT_BAD,
    ...customHabits
      .filter((h) => h.type === 'bad')
      .map((h) => ({
        key: h._id,
        label: h.name,
        emoji: h.emoji || '❌',
        isCustom: true
      }))
  ];

  const goodOptions = [
    ...DEFAULT_GOOD,
    ...customHabits
      .filter((h) => h.type === 'good')
      .map((h) => ({
        key: h._id,
        label: h.name,
        emoji: h.emoji || '✅',
        isCustom: true
      }))
  ];

  const reloadPairs = async () => {
    const res = await fetchPairs();
    setPairs(res.data.pairs || []);
  };

  useEffect(() => {
    const load = async () => {
      try {
        const [pairsRes, habitsRes] = await Promise.allSettled([
          fetchPairs(),
          fetchCustomHabits()
        ]);
        if (pairsRes.status === 'fulfilled') {
          setPairs(pairsRes.value.data.pairs || []);
        }
        if (habitsRes.status === 'fulfilled') {
          setCustomHabits(habitsRes.value.data.habits || []);
        }
      } catch {
        toast.error('Could not load data.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!selectedBad || !selectedGood) {
      return toast.error('Select both habits.');
    }

    const badOpt = badOptions.find((o) => o.key === selectedBad);
    const goodOpt = goodOptions.find((o) => o.key === selectedGood);
    if (!badOpt || !goodOpt) return;

    const planError = validatePlan(newPlan);
    if (planError) return toast.error(planError);

    setSaving(true);
    try {
      await createPair({
        badHabit: badOpt.key,
        badHabitLabel: badOpt.label,
        badHabitEmoji: badOpt.emoji,
        isCustomBad: !!badOpt.isCustom,
        goodHabit: goodOpt.key,
        goodHabitLabel: goodOpt.label,
        goodHabitEmoji: goodOpt.emoji,
        isCustomGood: !!goodOpt.isCustom,
        rules: {
          windowDays,
          requireBoth,
          minLoggedDays: 1
        },
        plan: cleanPlanInput(newPlan)
      });
      await reloadPairs();
      setSelectedBad('');
      setSelectedGood('');
      setWindowDays(7);
      setRequireBoth(true);
      setNewPlan({ cue: '', action: '' });
      toast.success('Replacement pair added');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not add pair.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setDeleteId(id);
    try {
      await deletePair(id);
      setPairs((p) => p.filter((pair) => pair._id !== id));
      toast.success('Pair removed');
    } catch {
      toast.error('Could not remove pair.');
    } finally {
      setDeleteId(null);
    }
  };

  const handleRulesChange = async (pairId, nextRules) => {
    setRulesSavingId(pairId);
    try {
      await updatePairRules(pairId, nextRules);
      await reloadPairs();
      toast.success('Rules updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update rules');
    } finally {
      setRulesSavingId(null);
    }
  };

  const startPlanEdit = (pair) => {
    setEditingPlanId(pair._id);
    setPlanDraft({ cue: pair.plan?.cue || '', action: pair.plan?.action || '' });
  };

  const savePlan = async (pair, draft) => {
    const planError = validatePlan(draft);
    if (planError) return toast.error(planError);

    setPlanSavingId(pair._id);
    try {
      await updatePairPlan(pair._id, cleanPlanInput(draft));
      await reloadPairs();
      setEditingPlanId(null);
      toast.success('Plan saved');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save plan.');
    } finally {
      setPlanSavingId(null);
    }
  };

  const ratesWithData = pairs
    .map((p) => p.stats?.successRate)
    .filter((r) => r != null && Number.isFinite(r));

  const avgSuccess = ratesWithData.length
    ? Math.round(ratesWithData.reduce((s, r) => s + r, 0) / ratesWithData.length)
    : null;

  const bestPair =
    pairs.length === 0
      ? null
      : pairs.reduce((a, b) => {
        const ar = a.stats?.successRate;
        const br = b.stats?.successRate;
        if (br == null) return a;
        if (ar == null) return b;
        return br > ar ? b : a;
      });

  if (loading) {
    return (
      <div className="page-loader">
        <Spinner size="md" label="Loading replacement map" />
      </div>
    );
  }

  const selectClass =
    'w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-brand-500)] focus:ring-2 focus:ring-[var(--color-brand-500)]/20';

  return (
    <div className="min-w-0 space-y-[var(--space-section)] pb-8">
      <div>
        <div className="mb-1 inline-flex items-center gap-2 text-[var(--color-brand-400)]">
          <RefreshCw className="h-4 w-4" aria-hidden />
          <span className="text-xs font-semibold uppercase tracking-wider">
            Replace
          </span>
        </div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--color-text)] sm:text-3xl">
          Habit replacement map
        </h1>
        <p className="mt-1 max-w-xl text-sm text-[var(--color-text-secondary)]">
          Link a hard habit to a better one. Success is measured over your
          window — not a single day.
        </p>
      </div>

      {pairs.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Card padding={4}>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Active pairs
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-[var(--color-brand-400)]">
              {pairs.length}
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">of 8 max</p>
          </Card>
          <Card padding={4}>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Avg success
            </p>
            <p
              className="mt-1 font-display text-3xl font-semibold"
              style={{ color: rateColor(avgSuccess) }}
            >
              {avgSuccess == null ? '—' : `${avgSuccess}%`}
            </p>
          </Card>
          <Card padding={4}>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Best pair
            </p>
            <p className="mt-2 text-sm font-semibold text-[var(--color-text)]">
              {bestPair
                ? `${bestPair.badHabitLabel} → ${bestPair.goodHabitLabel}`
                : '—'}
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              {bestPair?.stats?.successRate != null
                ? `${bestPair.stats.successRate}% · ${bestPair.stats.progressLabel || ''}`
                : bestPair?.stats?.progressLabel || ''}
            </p>
          </Card>
        </div>
      )}

      <div className="grid min-w-0 gap-4 lg:grid-cols-[1fr_1.35fr]">
        {/* Create form */}
        <Card padding={5} className="h-fit">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
            <Plus className="h-4 w-4 text-[var(--color-brand-400)]" aria-hidden />
            New replacement pair
          </h2>
          <p className="mb-4 text-xs text-[var(--color-text-secondary)]">
            Avoid one · do the other · track the window
          </p>

          <Divider className="mb-4" />

          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label
                htmlFor="bad-habit"
                className="mb-1.5 flex items-center gap-1.5 text-sm text-[var(--color-text-secondary)]"
              >
                <Ban className="h-3.5 w-3.5 text-[var(--color-danger)]" aria-hidden />
                Hard habit to avoid
              </label>
              <select
                id="bad-habit"
                value={selectedBad}
                onChange={(e) => setSelectedBad(e.target.value)}
                className={selectClass}
              >
                <option value="">Select…</option>
                {badOptions.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-center text-[var(--color-brand-400)]">
              <ArrowRight className="h-5 w-5" aria-hidden />
            </div>

            <div>
              <label
                htmlFor="good-habit"
                className="mb-1.5 flex items-center gap-1.5 text-sm text-[var(--color-text-secondary)]"
              >
                <CheckCircle2
                  className="h-3.5 w-3.5 text-[var(--color-success)]"
                  aria-hidden
                />
                Do this instead
              </label>
              <select
                id="good-habit"
                value={selectedGood}
                onChange={(e) => setSelectedGood(e.target.value)}
                className={selectClass}
              >
                <option value="">Select…</option>
                {goodOptions.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="window-days"
                className="mb-1.5 block text-sm text-[var(--color-text-secondary)]"
              >
                Progress window
              </label>
              <select
                id="window-days"
                value={windowDays}
                onChange={(e) => setWindowDays(Number(e.target.value))}
                className={selectClass}
              >
                {WINDOW_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    Last {n} days
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
                Success % = successful days ÷ window (e.g. 1/7 ≈ 14%).
              </p>
            </div>

            <fieldset className="space-y-2 rounded-[var(--radius-control)] border border-[var(--color-border)] p-3">
              <legend className="flex items-center gap-1.5 px-1 text-sm font-medium text-[var(--color-text)]">
                <Route className="h-3.5 w-3.5 text-[var(--color-brand-400)]" aria-hidden />
                If-then plan <span className="font-normal text-[var(--color-text-muted)]">(optional)</span>
              </legend>
              <ReplacementPlanFields
                idPrefix="new-plan"
                cue={newPlan.cue}
                action={newPlan.action}
                onChange={setNewPlan}
                suggestions={getSuggestedCues(selectedBad)}
                actionPlaceholder={
                  goodOptions.find((o) => o.key === selectedGood)?.label || 'do my replacement habit'
                }
                disabled={saving}
              />
            </fieldset>

            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[var(--color-text-secondary)]">
              <input
                type="checkbox"
                checked={requireBoth}
                onChange={(e) => setRequireBoth(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[var(--color-border)]"
              />
              <span>
                Require both: avoid hard habit <strong>and</strong> do the
                replacement
              </span>
            </label>

            <Button
              type="submit"
              label={saving ? 'Adding…' : 'Add pair'}
              variant="primary"
              size="md"
              width="100%"
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              isLoading={saving}
              isDisabled={saving || pairs.length >= 8}
            />
            <p className="text-right text-xs text-[var(--color-text-muted)]">
              {pairs.length}/8 pairs
            </p>
          </form>
        </Card>

        {/* List */}
        <section className="min-w-0 space-y-3">
          {pairs.length === 0 ? (
            <Card variant="muted" padding={8} className="flex min-h-[220px] flex-col items-center justify-center gap-3 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-[var(--radius-control)] bg-[var(--color-brand-600)]/12 text-[var(--color-brand-400)]">
                <Sparkles className="h-6 w-6" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-[var(--color-text)]">
                  No pairs yet
                </p>
                <p className="mt-1 max-w-xs text-xs text-[var(--color-text-secondary)]">
                  Create a pair on the left. Progress and window rules will show
                  here.
                </p>
              </div>
            </Card>
          ) : (
            pairs.map((pair) => {
              const rate = pair.stats?.successRate;
              const displayRate = rate == null ? 0 : rate;
              const rules = pair.rules || {};
              const busy = rulesSavingId === pair._id;

              return (
                <Card
                  key={pair._id}
                  padding={4}
                  className="space-y-3"
                >
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <Badge
                        variant="error"
                        icon={<Ban className="h-3.5 w-3.5" aria-hidden="true" />}
                        label={pair.badHabitLabel}
                      />
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-[var(--color-brand-400)]"
                        aria-hidden
                      />
                      <Badge
                        variant="success"
                        icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                        label={pair.goodHabitLabel}
                      />
                    </div>
                    <IconButton
                      label={`Delete ${pair.badHabitLabel} replacement pair`}
                      variant="destructive"
                      size="sm"
                      icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                      isDisabled={deleteId === pair._id}
                      onClick={() => handleDelete(pair._id)}
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--color-text-muted)]">
                      Progress
                    </span>
                    <div className="min-w-0 flex-1">
                      <ProgressBar
                        value={Math.min(100, Math.max(0, displayRate))}
                        max={100}
                        label={`${pair.badHabitLabel} replacement success rate`}
                        isLabelHidden
                        variant={rate == null ? 'neutral' : rate >= 70 ? 'success' : rate >= 45 ? 'warning' : 'error'}
                      />
                    </div>
                    <span
                      className="min-w-[40px] text-right text-sm font-semibold"
                      style={{ color: rateColor(rate) }}
                    >
                      {rate == null ? '…' : `${rate}%`}
                    </span>
                  </div>
                  {pair.stats?.progressLabel && (
                    <p className="text-[11px] text-[var(--color-text-secondary)]">
                      {pair.stats.progressLabel}
                    </p>
                  )}

                  <Card variant="muted" padding={3}>
                    {editingPlanId === pair._id ? (
                      <div className="space-y-3">
                        <ReplacementPlanFields
                          idPrefix={`plan-${pair._id}`}
                          cue={planDraft.cue}
                          action={planDraft.action}
                          onChange={setPlanDraft}
                          suggestions={pair.isCustomBad ? [] : getSuggestedCues(pair.badHabit)}
                          actionPlaceholder={pair.goodHabitLabel}
                          disabled={planSavingId === pair._id}
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            label={planSavingId === pair._id ? 'Saving…' : 'Save plan'}
                            variant="primary"
                            size="sm"
                            isLoading={planSavingId === pair._id}
                            isDisabled={planSavingId === pair._id || !planChanged(pair, planDraft)}
                            onClick={() => savePlan(pair, planDraft)}
                          />
                          <Button
                            label="Cancel"
                            variant="secondary"
                            size="sm"
                            isDisabled={planSavingId === pair._id}
                            onClick={() => setEditingPlanId(null)}
                          />
                          {describePlan(pair) && (
                            <Button
                              label="Remove plan"
                              variant="destructive"
                              size="sm"
                              isDisabled={planSavingId === pair._id}
                              onClick={() => savePlan(pair, { cue: '', action: '' })}
                              className="sm:ml-auto"
                            />
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2">
                        <Route
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-brand-400)]"
                          aria-hidden
                        />
                        <p className="min-w-0 flex-1 break-words text-xs leading-relaxed text-[var(--color-text)]">
                          {describePlan(pair)?.sentence || (
                            <span className="text-[var(--color-text-muted)]">
                              No plan yet. Decide in advance what you will do when the urge starts.
                            </span>
                          )}
                        </p>
                        <Button
                          label={describePlan(pair) ? 'Edit' : 'Add plan'}
                          variant="secondary"
                          size="sm"
                          icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                          onClick={() => startPlanEdit(pair)}
                        />
                      </div>
                    )}
                  </Card>

                  <Divider />
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-text-secondary)]">
                    <label className="flex items-center gap-1.5">
                      <span>Window</span>
                      <select
                        disabled={busy}
                        value={rules.windowDays || 7}
                        onChange={(e) =>
                          handleRulesChange(pair._id, {
                            ...rules,
                            windowDays: Number(e.target.value)
                          })
                        }
                        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-xs text-[var(--color-text)]"
                      >
                        {WINDOW_OPTIONS.map((n) => (
                          <option key={n} value={n}>
                            {n}d
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={rules.requireBoth !== false}
                        onChange={(e) =>
                          handleRulesChange(pair._id, {
                            ...rules,
                            requireBoth: e.target.checked
                          })
                        }
                        className="h-3.5 w-3.5 rounded"
                      />
                      Both required
                    </label>
                    <span>
                      Streak:{' '}
                      <strong className="text-[var(--color-text)]">
                        {pair.stats?.streak || 0}
                      </strong>
                    </span>
                    <span>
                      Logged:{' '}
                      <strong className="text-[var(--color-text)]">
                        {pair.stats?.totalEntries || 0}
                      </strong>
                    </span>
                    <div className="ml-auto flex gap-1">
                      {(pair.stats?.last7 || pair.stats?.lastN || []).map(
                        (d, i) => (
                          <span
                            key={i}
                            title={d === 'unlogged' ? 'not logged' : d}
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              background: DOT_COLORS[d] || DOT_COLORS.skip
                            }}
                          />
                        )
                      )}
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}