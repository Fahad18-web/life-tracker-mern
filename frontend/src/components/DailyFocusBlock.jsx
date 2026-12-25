import { useCallback, useEffect, useState } from 'react';
import { Target, Plus, Trash2, Check, Circle } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { TextInput } from '@astryxdesign/core/TextInput';
import toast from 'react-hot-toast';
import { getFocus, setFocus, toggleFocusItem } from '../api/focusAPI';
import { useAuth } from '../contexts/AuthContext';
import { getDateKey } from '../utils/dateKey';

const MAX = 3;


export default function DailyFocusBlock({ date: providedDate }) {
   const { user } = useAuth();
  const date = providedDate || getDateKey(new Date(), user?.timezone);
  const [items, setItems] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await getFocus(date);
      const focus = res.data?.focus ?? res.data?.data?.focus ?? res.data;
      setItems(Array.isArray(focus?.items) ? focus.items : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  const persist = async (nextItems) => {
    setSaving(true);
    try {
      const payload = nextItems.map((it) => ({
        text: it.text,
        _id: it._id,
        completed: Boolean(it.completed)
      }));
      const res = await setFocus(date, payload);
      const focus = res.data?.focus ?? res.data?.data?.focus ?? res.data;
      setItems(Array.isArray(focus?.items) ? focus.items : payload);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save focus');
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    if (items.length >= MAX) {
      toast.error(`Maximum ${MAX} focus items`);
      return;
    }
    setDraft('');
    await persist([...items, { text, completed: false }]);
  };

  const handleRemove = async (id) => {
    const next = items.filter((it) => String(it._id) !== String(id));
    await persist(next);
  };

  const handleToggle = async (it) => {
    if (!it._id) return;
    setSaving(true);
    try {
      const res = await toggleFocusItem(date, it._id, !it.completed);
      const focus = res.data?.focus ?? res.data?.data?.focus ?? res.data;
      setItems(Array.isArray(focus?.items) ? focus.items : items);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update item');
    } finally {
      setSaving(false);
    }
  };

  const done = items.filter((x) => x.completed).length;

  if (loading) {
    return (
      <Card padding={5} className="text-sm text-[var(--color-text-muted)]">
        Loading focus…
      </Card>
    );
  }

  return (
    <section
      aria-labelledby="daily-focus-title"
    >
      <Card padding={5}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-600)]/15 text-[var(--color-brand-400)]">
              <Target className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="daily-focus-title"
                className="text-sm font-semibold text-[var(--color-text)]"
              >
                Daily focus
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Up to {MAX} must-dos · {done}/{items.length || 0} done
              </p>
            </div>
          </div>
        </div>

        <ul className="space-y-2">
          {items.map((it) => (
            <li key={it._id || it.text}>
              <Card variant="muted" padding={2} className="flex min-w-0 items-center gap-2">
                <IconButton
                  label={it.completed ? 'Mark incomplete' : 'Mark complete'}
                  icon={
                    it.completed
                      ? <Check className="h-4 w-4" aria-hidden="true" />
                      : <Circle className="h-4 w-4" aria-hidden="true" />
                  }
                  variant={it.completed ? 'primary' : 'secondary'}
                  size="sm"
                  isDisabled={saving || !it._id}
                  onClick={() => handleToggle(it)}
                />
                <span
                  className={`min-w-0 flex-1 break-words text-sm ${
                    it.completed
                      ? 'text-[var(--color-text-muted)] line-through'
                      : 'text-[var(--color-text)]'
                  }`}
                >
                  {it.text}
                </span>
                <IconButton
                  label="Remove focus item"
                  icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                  variant="ghost"
                  size="sm"
                  isDisabled={saving}
                  onClick={() => handleRemove(it._id)}
                />
              </Card>
            </li>
          ))}
        </ul>

      {items.length < MAX && (
        <form onSubmit={handleAdd} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
          <TextInput
            id="focus-draft"
            label="New focus item"
            isLabelHidden
            size="md"
            width="100%"
            value={draft}
            onChange={(value) => setDraft(value.slice(0, 120))}
            placeholder="e.g. Finish API docs 45 min"
            isDisabled={saving}
            containerClassName="min-w-0 flex-1"
          />
          <Button
            type="submit"
            label="Add"
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            variant="primary"
            size="md"
            isDisabled={saving || !draft.trim()}
          />
        </form>
      )}
      </Card>
    </section>
  );
}