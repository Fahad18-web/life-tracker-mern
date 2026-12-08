import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Leaf, ArrowLeft } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { TextInput } from '@astryxdesign/core/TextInput';
import { InputGroup } from '@astryxdesign/core/InputGroup';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Banner } from '@astryxdesign/core/Banner';
import { Divider } from '@astryxdesign/core/Divider';
import { useAuth } from '../../contexts/AuthContext';
import Seo from '../../components/seo/Seo';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email.trim() || !form.password) return;
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password, rememberMe);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[var(--color-bg)] px-4 py-10">
      <Seo
        title="Sign in"
        description="Sign in to LifeTracker to log habits, track streaks, and view your dashboard."
        path="/login"
        noIndex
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
              Sign in
            </h1>
            <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
              Continue building better days — one honest log at a time.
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
                id="login-email"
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
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--color-text-primary)]">
                    Password
                  </span>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[var(--color-brand-400)] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                <InputGroup label="Password" isLabelHidden size="lg" isRequired>
                  <TextInput
                    id="login-password"
                    htmlName="password"
                    type={showPassword ? 'text' : 'password'}
                    label="Password"
                    isLabelHidden
                    isRequired
                    autoComplete="current-password"
                    placeholder="••••••••"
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
              </div>
            </FormLayout>

            <CheckboxInput
              id="remember-me"
              htmlName="rememberMe"
              label="Remember me for 14 days"
              size="sm"
              value={rememberMe}
              onChange={(checked) => setRememberMe(checked)}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              width="100%"
              isLoading={loading}
              isDisabled={loading}
              label={loading ? 'Signing in…' : 'Sign in'}
            />
          </form>

          <Divider className="my-6" />

          <p className="text-center text-sm text-[var(--color-text-muted)]">
            Don&apos;t have an account?{' '}
            <Link
              to="/register"
              className="font-semibold text-[var(--color-brand-400)] hover:underline"
            >
              Create one
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
