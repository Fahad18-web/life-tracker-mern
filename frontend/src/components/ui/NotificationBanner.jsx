import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { useNotification } from '../../contexts/NotificationContext';

/**
 * In-app log reminder — calm copy (Phase C).
 * Show/hide logic stays in NotificationContext.
 */
export default function NotificationBanner() {
  const { showBanner, dismiss } = useNotification();
  const navigate = useNavigate();

  if (!showBanner) return null;

  return (
    <div
      className="sticky top-14 z-40 bg-[var(--color-bg)]"
    >
      <div className="mx-auto max-w-6xl px-4 py-2 sm:px-6">
        <Banner
          status="info"
          role="alert"
          aria-live="polite"
          icon={<Bell className="h-4 w-4" aria-hidden="true" />}
          title="No log for today yet"
          description="One minute is enough — protect a streak or start a small comeback."
          isDismissable
          dismissLabel="Dismiss reminder"
          onDismiss={dismiss}
          endContent={
            <Button
              label="Log now"
              variant="primary"
              size="sm"
              onClick={() => navigate('/log')}
            />
          }
        />
      </div>
    </div>
  );
}