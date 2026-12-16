import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Leaf, CheckCircle2, XCircle } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Spinner } from '@astryxdesign/core/Spinner';
import { verifyEmail } from '../../api/authAPI';
import { useAuth } from '../../contexts/AuthContext';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { completeVerification } = useAuth();
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setStatus('error');
      setMessage('Missing verification token.');
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await verifyEmail(token);
        if (cancelled) return;
        const { token: jwt, user, message: msg } = res.data;
        if (jwt && user && completeVerification) {
          completeVerification(jwt, user);
        }
        setStatus('ok');
        setMessage(msg || 'Email verified successfully.');
        setTimeout(() => navigate('/dashboard', { replace: true }), 1500);
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setMessage(
          err.response?.data?.message || 'Invalid or expired verification link.'
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [params, completeVerification, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4">
      <Card padding={6} width="100%" maxWidth={448} className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-brand-500)]/12 text-[var(--color-brand-400)]">
          <Leaf className="h-6 w-6" aria-hidden="true" />
        </div>

        {status === 'loading' && (
          <div className="flex flex-col items-center gap-3">
            <Spinner size="md" label="Verifying your email" />
            <p className="text-sm text-[var(--color-text-muted)]">
              Verifying your email…
            </p>
          </div>
        )}

        {status === 'ok' && (
          <>
            <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-[var(--color-success)]" aria-hidden="true" />
            <Badge variant="success" label="Verified" />
            <h1 className="font-display text-xl font-semibold text-[var(--color-text)]">
              Email verified
            </h1>
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">{message}</p>
            <p className="mt-4 text-xs text-[var(--color-text-muted)]">Redirecting to dashboard…</p>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle className="mx-auto mb-3 h-10 w-10 text-[var(--color-danger)]" aria-hidden="true" />
            <Banner
              status="error"
              role="alert"
              title="Verification failed"
              description={message}
            />
            <Button
              href="/login"
              label="Back to sign in"
              variant="secondary"
              size="md"
              width="100%"
              className="mt-5"
            />
          </>
        )}
      </Card>
    </div>
  );
}