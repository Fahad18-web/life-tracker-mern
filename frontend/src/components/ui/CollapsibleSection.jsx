import { useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Collapsible } from '@astryxdesign/core/Collapsible';

/**
 * Accessible collapse for secondary dashboard blocks.
 * defaultOpen=false → less noise on first paint.
 */
export default function CollapsibleSection({
  title,
  subtitle,
  icon: Icon,
  defaultOpen = false,
  children,
  storageKey
}) {
  const [open, setOpen] = useState(() => {
    if (storageKey && typeof window !== 'undefined') {
      try {
        const v = localStorage.getItem(storageKey);
        if (v === '1') return true;
        if (v === '0') return false;
      } catch {
        /* ignore */
      }
    }
    return defaultOpen;
  });

  const handleOpenChange = (next) => {
    setOpen(next);
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, next ? '1' : '0');
      } catch {
        /* ignore */
      }
    }
  };

  return (
    <Card padding={0}>
      <Collapsible
        isOpen={open}
        onOpenChange={handleOpenChange}
        trigger={
          <span className="flex min-w-0 flex-1 items-center gap-3 text-left">
            {Icon ? (
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-500)]/12 text-[var(--color-brand-400)]">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            ) : null}
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-[var(--color-text)]">
                {title}
              </span>
              {subtitle ? (
                <span className="block text-xs text-[var(--color-text-muted)]">
                  {subtitle}
                </span>
              ) : null}
            </span>
          </span>
        }
      >
        <div className="px-4 pb-4">{children}</div>
      </Collapsible>
    </Card>
  );
}