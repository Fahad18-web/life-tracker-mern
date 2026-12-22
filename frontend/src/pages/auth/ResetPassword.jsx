import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Leaf } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { TextInput } from '@astryxdesign/core/TextInput';
import { InputGroup } from '@astryxdesign/core/InputGroup';
import { Divider } from '@astryxdesign/core/Divider';
import { Banner } from '@astryxdesign/core/Banner';
import Seo from '../../components/seo/Seo';
import { resetPassword } from '../../api/authAPI';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (password !== confirm) {
      toast.error('Passwords do not match');
      return;
    }
    if (!token) {
      toast.error('Missing reset token');
      return;
    }
    setLoading(true);
    try {
      const res = await resetPassword(token, password);
      toast.success(
        res.data?.message || res.data?.data?.message || 'Password updated'
      );
      navigate('/login');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4">
      <Seo title="Reset password" path="/reset-password" noIndex />
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-brand-500)]/12 text-[var(--color-brand-400)]">
            <Leaf className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-[var(--color-text)]">
            Set new password
          </h1>
        </div>

        <Card padding={6}>
          {!token ? (
            <Banner
              status="error"
              title="Invalid reset link"
              description="Request a new reset from the sign-in page."
            />
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <InputGroup label="New password" size="lg" isRequired>
                  <TextInput
                    id="new-password"
                    htmlName="password"
                    type={show ? 'text' : 'password'}
                    label="New password"
                    isLabelHidden
                    isRequired
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    size="lg"
                    width="100%"
                    value={password}
                    onChange={setPassword}
                  />
                  <IconButton
                    icon={
                      show ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )
                    }
                    label={show ? 'Hide password' : 'Show password'}
                    variant="ghost"
                    size="lg"
                    onClick={() => setShow((v) => !v)}
                  />
                </InputGroup>
              </div>

              <TextInput
                id="confirm-password"
                htmlName="confirmPassword"
                type={show ? 'text' : 'password'}
                label="Confirm password"
                isRequired
                autoComplete="new-password"
                placeholder="Enter the password again"
                size="lg"
                width="100%"
                value={confirm}
                onChange={setConfirm}
              />

              <Divider />

              <Button
                type="submit"
                label={loading ? 'Updating…' : 'Update password'}
                variant="primary"
                size="lg"
                width="100%"
                isLoading={loading}
                isDisabled={loading}
              />
            </form>
          )}
        </Card>

        <p className="mt-6 text-center text-sm">
          <Button href="/login" label="Back to sign in" variant="ghost" size="sm" />
        </p>
      </div>
    </div>
  );
}