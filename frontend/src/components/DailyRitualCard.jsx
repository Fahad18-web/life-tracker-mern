
import { useCallback, useEffect, useState } from 'react';
import { Sunrise, Moon, Save } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import toast from 'react-hot-toast';
import { getRitual, saveRitual } from '../api/ritualAPI';
import { useAuth } from '../contexts/AuthContext';
import { getDateKey } from '../utils/dateKey';

const empty = {
  morningPlan: '',
  nightWin: '',
  nightBlocker: '',
  tomorrowTarget: ''
};

export default function DailyRitualCard({ date: providedDate } = {}) {
  const { user } = useAuth();

  const date =
    providedDate || getDateKey(new Date(), user?.timezone);

  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [savingMorning, setSavingMorning] = useState(false);
  const [savingNight, setSavingNight] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await getRitual(date);
      const r = res.data?.ritual ?? res.data?.data?.ritual ?? res.data ?? {};

      setForm({
        morningPlan: r.morningPlan || '',
        nightWin: r.nightWin || '',
        nightBlocker: r.nightBlocker || '',
        tomorrowTarget: r.tomorrowTarget || ''
      });
    } catch {
      setForm(empty);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  const onChange = (key) => (value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const saveMorning = async (e) => {
    e.preventDefault();
    setSavingMorning(true);

    try {
      const res = await saveRitual(date, {
        morningPlan: form.morningPlan
      });

      const r = res.data?.ritual ?? res.data?.data?.ritual;

      if (r) {
        setForm((prev) => ({
          ...prev,
          morningPlan: r.morningPlan || ''
        }));
      }

      toast.success('Morning plan saved');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save plan');
    } finally {
      setSavingMorning(false);
    }
  };

  const saveNight = async (e) => {
    e.preventDefault();
    setSavingNight(true);

    try {
      const res = await saveRitual(date, {
        nightWin: form.nightWin,
        nightBlocker: form.nightBlocker,
        tomorrowTarget: form.tomorrowTarget
      });

      const r = res.data?.ritual ?? res.data?.data?.ritual;

      if (r) {
        setForm((prev) => ({
          ...prev,
          nightWin: r.nightWin || '',
          nightBlocker: r.nightBlocker || '',
          tomorrowTarget: r.tomorrowTarget || ''
        }));
      }

      toast.success('Night review saved');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save review');
    } finally {
      setSavingNight(false);
    }
  };

  if (loading) {
    return (
      <Card padding={5} className="text-sm text-[var(--color-text-muted)]">
        Loading ritual…
      </Card>
    );
  }

  return (
    <section className="space-y-3">
      {/* Morning */}
      <form
        onSubmit={saveMorning}
      >
        <Card padding={5}>
          <div className="mb-3 flex items-center gap-2">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-warning)]/15 text-[var(--color-warning)]">
              <Sunrise className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Morning plan
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                One intention for today (2 minutes)
              </p>
            </div>
          </div>

          <TextArea
            id="morning-plan"
            label="Today I will…"
            rows={2}
            htmlMaxLength={300}
            value={form.morningPlan}
            onChange={onChange('morningPlan')}
            placeholder="e.g. Ship focus API + 45 min deep coding"
          />
          <Button
            type="submit"
            label={savingMorning ? 'Saving plan…' : 'Save plan'}
            icon={<Save className="h-4 w-4" aria-hidden="true" />}
            variant="primary"
            size="sm"
            isLoading={savingMorning}
            isDisabled={savingMorning}
            className="mt-3"
          />
        </Card>
      </form>

      {/* Night */}
      <form
        onSubmit={saveNight}
      >
        <Card padding={5}>
          <div className="mb-3 flex items-center gap-2">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-600)]/15 text-[var(--color-brand-400)]">
              <Moon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Night review
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Close the day in 2 minutes
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <TextArea
              id="night-win"
              label="What went well?"
              rows={2}
              htmlMaxLength={300}
              value={form.nightWin}
              onChange={onChange('nightWin')}
              placeholder="One win, even small"
            />

            <TextArea
              id="night-blocker"
              label="What got in the way?"
              rows={2}
              htmlMaxLength={300}
              value={form.nightBlocker}
              onChange={onChange('nightBlocker')}
              placeholder="Distraction, energy, unclear task…"
            />

            <TextInput
              id="tomorrow-target"
              label="Tomorrow’s #1 target"
              type="text"
              size="md"
              width="100%"
              value={form.tomorrowTarget}
              onChange={(value) => onChange('tomorrowTarget')(value.slice(0, 200))}
              placeholder="Single most important outcome"
            />
          </div>

          <Button
            type="submit"
            label={savingNight ? 'Saving review…' : 'Save review'}
            icon={<Save className="h-4 w-4" aria-hidden="true" />}
            variant="primary"
            size="sm"
            isLoading={savingNight}
            isDisabled={savingNight}
            className="mt-3"
          />
        </Card>
      </form>
    </section>
  );
}
