import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { resendVerification } from '../../api/authAPI';

export default function CheckEmail() {
  const [params] = useSearchParams();
  const email = params.get('email') || '';
  const [sending, setSending] = useState(false);

  const handleResend = async () => {
    if (!email) {
      toast.error('Email is missing. Register again or open the link from your inbox.');
      return;
    }
    setSending(true);
    try {
      const res = await resendVerification(email);
      toast.success(res.data?.message || 'If an account exists, a new link was sent.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not resend email');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4">
      <Card padding={6} width="100%" maxWidth={448} className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-brand-500)]/12 text-[var(--color-brand-400)]">
          <Mail className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-xl font-semibold text-[var(--color-text)]">
          Check your email
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">
          We sent a verification link
          {email ? (
            <>
              {' '}
              to <strong className="text-[var(--color-text)]">{email}</strong>
            </>
          ) : null}
          . Verify your email to access LifeTracker.
        </p>
        <Divider className="my-5" />
        <Button
          label={sending ? 'Sending…' : 'Resend verification link'}
          variant="secondary"
          size="md"
          width="100%"
          isLoading={sending}
          isDisabled={sending || !email}
          onClick={handleResend}
        />
        <Button
          href="/login"
          label="Back to sign in"
          variant="ghost"
          size="sm"
          width="100%"
          className="mt-3"
        />
      </Card>
    </div>
  );
}