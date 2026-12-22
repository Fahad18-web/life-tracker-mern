import { useState } from 'react';
import toast from 'react-hot-toast';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { useAuth } from '../../contexts/AuthContext';
import { resendVerification } from '../../api/authAPI';

export default function EmailVerifyBanner() {
  const { user } = useAuth();
  const [sending, setSending] = useState(false);

  if (!user || user.emailVerified) return null;

  const handleResend = async () => {
    setSending(true);
    try {
      await resendVerification();
      toast.success('Verification email sent. Check your inbox.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not resend email');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-2 sm:px-6">
      <Banner
        status="warning"
        title="Verify your email"
        description={<>Please verify <strong>{user.email}</strong> to secure your account.</>}
        endContent={
          <Button
            label={sending ? 'Sending…' : 'Resend email'}
            variant="secondary"
            size="sm"
            isLoading={sending}
            isDisabled={sending}
            onClick={handleResend}
          />
        }
      />
    </div>
  );
}