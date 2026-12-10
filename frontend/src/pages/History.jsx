
import { Trash2, ScrollText, ClipboardList } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Badge } from '@astryxdesign/core/Badge';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Spinner } from '@astryxdesign/core/Spinner';
import { useEntries } from '../hooks/useEntries';

const GRADE_BADGE_VARIANT = {
  A: 'success',
  B: 'green',
  C: 'warning',
  D: 'orange',
  F: 'error'
};

const MOOD = ['😞', '😐', '🙂', '😊', '🤩'];

export default function History() {
  const { entries, loading, remove } = useEntries();

  if (loading) {
    return (
      <div className="page-loader">
        <Spinner size="md" label="Loading history" />
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-1 inline-flex items-center gap-2 text-[var(--color-brand-400)]">
            <ScrollText className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider">History</span>
          </div>

          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--color-text)] sm:text-3xl">
            Entry History
          </h1>

          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            {entries.length} entr{entries.length === 1 ? 'y' : 'ies'} logged
          </p>
        </div>

        {entries.length > 0 && (
          <Badge
            variant="neutral"
            icon={<ClipboardList className="h-4 w-4" aria-hidden="true" />}
            label="Your activity records"
          />
        )}
      </div>

      {entries.length === 0 ? (
        /* Empty State */
        <Card padding={8} className="text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-brand-500)]/10">
            <ScrollText className="h-7 w-7 text-[var(--color-brand-400)]" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            No entries yet
          </h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Start logging today to build your history.
          </p>
        </Card>
      ) : (
        /* History Table */
        <Card padding={0} className="min-w-0">
          <div className="overflow-x-auto">
            <table aria-label="Entry history" className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-[var(--color-surface-2)]">
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)]/60 text-xs uppercase tracking-wider text-[var(--color-text-muted)]">
                  <th scope="col" className="px-4 py-4 font-semibold">Date</th>
                  <th scope="col" className="px-4 py-4 font-semibold">Score</th>
                  <th scope="col" className="px-4 py-4 font-semibold">Grade</th>
                  <th scope="col" className="px-4 py-4 font-semibold">Mood</th>
                  <th scope="col" className="px-4 py-4 font-semibold">Notes</th>
                  <th scope="col" className="px-4 py-4 font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>

              <tbody>
                {entries.map((e) => (
                  <tr
                    key={e._id}
                    className="border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-surface-2)]/60"
                  >
                    <td className="whitespace-nowrap px-4 py-4 text-[var(--color-text)]">
                      {e.date}
                    </td>

                    <td className="px-4 py-4 font-semibold text-[var(--color-text)]">
                      {e.netScore}
                    </td>

                    <td className="px-4 py-4">
                      <Badge
                        variant={GRADE_BADGE_VARIANT[e.grade] || 'neutral'}
                        label={e.grade}
                      />
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-surface-2)] text-lg"
                        role="img"
                        aria-label={`Mood ${e.mood} of 5`}
                      >
                        {MOOD[e.mood - 1] || '—'}
                      </span>
                    </td>

                    <td className="max-w-[220px] truncate px-4 py-4 text-[var(--color-text-secondary)]">
                      {e.notes?.slice(0, 60) || '—'}
                      {e.notes?.length > 60 ? '…' : ''}
                    </td>

                    <td className="px-4 py-4">
                      <IconButton
                        label="Delete entry"
                        variant="destructive"
                        size="sm"
                        icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                        onClick={() => {
                          if (confirm('Delete this entry?')) remove(e._id);
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
