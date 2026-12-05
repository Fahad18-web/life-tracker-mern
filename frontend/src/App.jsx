import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { Theme as AstryxTheme } from '@astryxdesign/core/theme';
import { LinkProvider } from '@astryxdesign/core/Link';
import { Spinner } from '@astryxdesign/core/Spinner';
import { neutralTheme } from '@astryxdesign/theme-neutral';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { NotificationProvider } from './contexts/NotificationContext';
import ProtectedRoute from './components/ui/ProtectedRoute';
import Header from './components/layout/Header';
import NotificationBanner from './components/ui/NotificationBanner';
import EmailVerifyBanner from './components/ui/EmailVerifyBanner';
import WhatsNew from './components/WhatsNew';

const CheckEmail = lazy(() => import('./pages/auth/CheckEmail'));
const VerifyEmail = lazy(() => import('./pages/auth/VerifyEmail'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Log = lazy(() => import('./pages/Log'));
const History = lazy(() => import('./pages/History'));
const Trends = lazy(() => import('./pages/Trends'));
const ManageHabits = lazy(() => import('./pages/ManageHabits'));
const Profile = lazy(() => import('./pages/Profile'));
const HabitReplacementPage = lazy(() => import('./pages/HabitReplacementPage'));
const WeeklyReview = lazy(() => import('./pages/WeeklyReview'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const Settings = lazy(() => import('./pages/Settings'));

function InnerProviders({ children }) {
  return <NotificationProvider>{children}</NotificationProvider>;
}

function RouterLink({ href, ...props }) {
  return <Link to={href} {...props} />;
}

function AppLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      <Header />
      <WhatsNew />
      <EmailVerifyBanner />
      <NotificationBanner />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}

function PageLoader() {
  return (
    <div className="page-loader gap-2.5">
      <Spinner size="md" label="Loading page" />
      <span className="text-sm text-[var(--color-text-muted)]">Loading…</span>
    </div>
  );
}

function AstryxThemeAdapter({ children }) {
  const { theme } = useTheme();
  return (
    <AstryxTheme theme={neutralTheme} mode={theme}>
      {children}
    </AstryxTheme>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AstryxThemeAdapter>
        <AuthProvider>
        <InnerProviders>
          <BrowserRouter>
            <LinkProvider component={RouterLink}>
            <Toaster
              position="top-right"
              toastOptions={{
                style: {
                  background: 'var(--color-surface)',
                  color: 'var(--color-text)',
                  border: '1px solid var(--color-border)',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '14px',
                  boxShadow: '0 8px 30px rgba(0,0,0,0.25)'
                },
                success: {
                  iconTheme: {
                    primary: 'var(--color-success)',
                    secondary: 'var(--color-surface)'
                  }
                },
                error: {
                  iconTheme: {
                    primary: 'var(--color-danger)',
                    secondary: 'var(--color-surface)'
                  }
                }
              }}
            />
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/check-email" element={<CheckEmail />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />

                <Route
                  path="/onboarding"
                  element={
                    <ProtectedRoute>
                      <Onboarding />
                    </ProtectedRoute>
                  }
                />

                <Route path="/dashboard" element={<ProtectedRoute><AppLayout><Dashboard /></AppLayout></ProtectedRoute>} />
                <Route path="/log" element={<ProtectedRoute><AppLayout><Log /></AppLayout></ProtectedRoute>} />
                <Route path="/history" element={<ProtectedRoute><AppLayout><History /></AppLayout></ProtectedRoute>} />
                <Route path="/trends" element={<ProtectedRoute><AppLayout><Trends /></AppLayout></ProtectedRoute>} />
                <Route path="/review" element={<ProtectedRoute><AppLayout><WeeklyReview /></AppLayout></ProtectedRoute>} />
                <Route path="/habits" element={<ProtectedRoute><AppLayout><ManageHabits /></AppLayout></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><AppLayout><Profile /></AppLayout></ProtectedRoute>} />
                <Route path="/replacements" element={<ProtectedRoute><AppLayout><HabitReplacementPage /></AppLayout></ProtectedRoute>} />
                <Route path="/settings" element={<ProtectedRoute><AppLayout><Settings /></AppLayout></ProtectedRoute>} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            </LinkProvider>
          </BrowserRouter>
        </InnerProviders>
      </AuthProvider>
      </AstryxThemeAdapter>
    </ThemeProvider>
  );
}