import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Leaf, ArrowLeft } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { TextInput } from '@astryxdesign/core/TextInput';
import { InputGroup } from '@astryxdesign/core/InputGroup';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Banner } from '@astryxdesign/core/Banner';
import { Divider } from '@astryxdesign/core/Divider';
import { useAuth } from '../../contexts/AuthContext';
import PasswordStrength from '../../components/PasswordStrength';
import { validatePassword } from '../../utils/passwordStrength';
import Seo from '../../components/seo/Seo';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !validatePassword(form.password).ok) {
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await register(form.name, form.email, form.password);
      if (data?.requiresVerification) {
        navigate(`/check-email?email=${encodeURIComponent(form.email)}`);
        return;
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const passwordValid = validatePassword(form.password).ok;

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[var(--color-bg)] px-4 py-10">
      <Seo
        title="Create account"
        description="Create a free LifeTracker account to start daily habit logging, streaks, and habit replacement."
        path="/register"
      />

      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-[var(--color-text)] no-underline"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-brand-500)]/25 bg-[var(--color-brand-600)]/14 text-[var(--color-brand-400)]">
              <Leaf className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-semibold">LifeTracker</span>
          </Link>

          <Button
            href="/"
            label="Home"
            variant="ghost"
            size="sm"
            icon={<ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}
          />
        </div>

        <Card padding={6}>
          <div className="mb-6">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--color-text)] sm:text-3xl">
              Create your account
            </h1>
            <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
              Free to start. Verify your email, then log your first day.
            </p>
          </div>

          {error ? (
            <div className="mb-5">
              <Banner status="error" role="alert" title={error} />
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-5">
            <FormLayout defaultOptionality="required">
              <TextInput
                id="register-name"
                htmlName="name"
                type="text"
                label="Full name"
                isRequired
                autoComplete="name"
                placeholder="Your name"
                size="lg"
                width="100%"
                value={form.name}
                onChange={(value) => setForm({ ...form, name: value })}
              />

              <TextInput
                id="register-email"
                htmlName="email"
                type="email"
                label="Email"
                isRequired
                autoComplete="email"
                placeholder="you@email.com"
                size="lg"
                width="100%"
                value={form.email}
                onChange={(value) => setForm({ ...form, email: value })}
              />

              <div>
                <InputGroup label="Password" size="lg" isRequired>
                  <TextInput
                    id="register-password"
                    htmlName="password"
                    type={showPassword ? 'text' : 'password'}
                    label="Password"
                    isLabelHidden
                    isRequired
                    autoComplete="new-password"
                    placeholder="Min 8 characters"
                    size="lg"
                    width="100%"
                    value={form.password}
                    onChange={(value) => setForm({ ...form, password: value })}
                  />
                  <IconButton
                    icon={
                      showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )
                    }
                    label={showPassword ? 'Hide password' : 'Show password'}
                    variant="ghost"
                    size="lg"
                    onClick={() => setShowPassword((v) => !v)}
                  />
                </InputGroup>

                <PasswordStrength password={form.password} />
              </div>
            </FormLayout>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              width="100%"
              isLoading={loading}
              isDisabled={loading || !passwordValid}
              label={loading ? 'Creating account…' : 'Create account'}
            />
          </form>

          <Divider className="my-6" />

          <p className="text-center text-sm text-[var(--color-text-muted)]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-[var(--color-brand-400)] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
