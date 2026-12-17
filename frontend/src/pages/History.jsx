import { useState, useMemo } from 'react';
import {
  Trash2,
  ScrollText,
  ClipboardList,
  Frown,
  Meh,
  Smile,
  Laugh
} from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { useEntries } from '../hooks/useEntries';

const GRADE_BADGE_VARIANT = {
  A: 'success',
  B: 'green',
  C: 'warning',
  D: 'orange',
  F: 'error'
};

const MOOD_META = {
  1: { label: 'Low', icon: Frown, color: 'text-[var(--color-danger)]' },
  2: { label: 'Okay', icon: Meh, color: 'text-[var(--color-warning)]' },
  3: { label: 'Good', icon: Smile, color: 'text-[var(--color-text-secondary)]' },
  4: { label: 'Great', icon: Smile, color: 'text-[var(--color-brand-400)]' },
  5: { label: 'Awesome', icon: Laugh, color: 'text-[var(--color-success)]' }
};

function LoadingHistory() {
  return (
    <div className="space-y-6" role="status" aria-busy="true">
      <span className="sr-only">Loading history…</span>
      <div className="space-y-2">
        <Skeleton width={90} height={14} radius={1} index={0} />
        <Skeleton width={200} height={32} radius={2} index={1} />
        <Skeleton width={130} height={16} radius={1} index={2} />
      </div>
      <Card padding={4}>
        <div className="space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} width="100%" height={44} radius={2} index={3 + i} />
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function History() {
  const { entries, loading, remove } = useEntries();
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const columns = useMemo(
    () => [
      {
        key: 'date',
        header: 'Date',
        width: proportional(1, { minWidth: 112 }),
        renderCell: (item) => (
          <span className="whitespace-nowrap font-medium text-[var(--color-text)]">
            {item.date}
          </span>
        )
      },
      {
        key: 'netScore',
        header: 'Score',
        width: pixel(88),
        renderCell: (item) => (
          <span className="font-display font-semibold text-[var(--color-text)]">
            {item.netScore}
          </span>
        )
      },
      {
        key: 'grade',
        header: 'Grade',
        width: pixel(92),
        renderCell: (item) => (
          <Badge
            variant={GRADE_BADGE_VARIANT[item.grade] || 'neutral'}
            label={item.grade || '—'}
          />
        )
      },
      {
        key: 'mood',
        header: 'Mood',
        width: pixel(120),
        renderCell: (item) => {
          const meta = MOOD_META[item.mood];
          if (!meta) {
            return <span className="text-[var(--color-text-muted)]">—</span>;
          }
          const MoodIcon = meta.icon;
          return (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)]">
              <MoodIcon className={`h-4 w-4 shrink-0 ${meta.color}`} aria-hidden="true" />
              <span>{meta.label}</span>
            </span>
          );
        }
      },
      {
        key: 'notes',
        header: 'Notes',
        width: proportional(2, { minWidth: 160 }),
        renderCell: (item) => (
          <span className="block truncate text-[var(--color-text-secondary)]">
            {item.notes ? item.notes : '—'}
          </span>
        )
      },
      {
        key: 'actions',
        header: '',
        width: pixel(64),
        align: 'end',
        resizable: false,
        renderCell: (item) => (
          <IconButton
            label={`Delete entry for ${item.date}`}
            variant="ghost"
            size="sm"
            icon={<Trash2 className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />}
            onClick={() => setDeleteTarget(item)}
          />
        )
      }
    ],
    []
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await remove(deleteTarget._id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <LoadingHistory />;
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
            icon={<ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />}
            label="Your activity records"
          />
        )}
      </div>

      {entries.length === 0 ? (
        <Card padding={6}>
          <EmptyState
            icon={<ScrollText className="h-7 w-7" aria-hidden="true" />}
            title="No entries yet"
            description="Start logging today to build your daily history."
            actions={
              <Button href="/log" label="Log today" variant="primary" size="md" />
            }
          />
        </Card>
      ) : (
        <Card padding={0} className="min-w-0 overflow-hidden">
          <Table
            data={entries}
            idKey="_id"
            columns={columns}
            density="balanced"
            dividers="rows"
            hasHover
            textOverflow="truncate"
            aria-label="Entry history"
          />
        </Card>
      )}

      <AlertDialog
        isOpen={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
        title="Delete entry?"
        description={
          deleteTarget
            ? `This will permanently remove your logged entry for ${deleteTarget.date}. This action cannot be undone.`
            : ''
        }
        cancelLabel="Cancel"
        actionLabel={deleting ? 'Deleting…' : 'Delete'}
        actionVariant="destructive"
        isActionLoading={deleting}
        onAction={handleConfirmDelete}
      />
    </div>
  );
}
