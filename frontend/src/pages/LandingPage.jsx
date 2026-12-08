import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Leaf,
  Sun,
  Moon,
  Menu,
  CheckCircle2,
  Calculator,
  Smile,
  Flame,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  Clock,
  BarChart3,
  Check,
  RotateCcw,
  Sunrise,
  Dumbbell,
  BookOpen,
  HeartHandshake,
  Laptop,
  BedDouble,
  Salad,
  Droplets,
  Smartphone,
  Utensils,
  Frown,
  Meh,
  Laugh,
  Lightbulb,
  X
} from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Card } from '@astryxdesign/core/Card';
import { Badge } from '@astryxdesign/core/Badge';
import { Divider } from '@astryxdesign/core/Divider';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible';
import { useTheme } from '../contexts/ThemeContext';
import Seo from '../components/seo/Seo';
import JsonLd from '../components/seo/JsonLd';
import {
  DEFAULT_TITLE,
  DEFAULT_DESCRIPTION,
  LANDING_FAQS,
  buildWebAppJsonLd,
  buildFaqJsonLd,
  buildOrganizationJsonLd
} from '../config/seo';

const GOOD_HABITS = [
  { icon: Sunrise, label: 'Morning Routine', category: 'Routine' },
  { icon: Dumbbell, label: 'Exercise', category: 'Health' },
  { icon: BookOpen, label: 'Quran & Reading', category: 'Spirit' },
  { icon: HeartHandshake, label: 'Daily Prayer', category: 'Spirit' },
  { icon: Laptop, label: 'Coding Practice', category: 'Focus' },
  { icon: BedDouble, label: 'Quality Sleep', category: 'Health' },
  { icon: Salad, label: 'Healthy Diet', category: 'Health' },
  { icon: Droplets, label: 'Hydration', category: 'Health' }
];

const BAD_HABITS = [
  { icon: Smartphone, label: 'Excessive Social Media', impact: 'Attention' },
  { icon: Clock, label: 'Procrastination', impact: 'Time' },
  { icon: Utensils, label: 'Junk Food', impact: 'Health' },
  { icon: Moon, label: 'Sleeping Late', impact: 'Energy' },
  { icon: Sunrise, label: 'Missing Fajr', impact: 'Spirit' }
];

const GRADES = [
  {
    grade: 'A',
    range: '85+',
    badgeVariant: 'success',
    tone: 'success',
    label: 'Exceptional Day',
    desc: 'Deep focus, spiritual connection, and consistent positive momentum.'
  },
  {
    grade: 'B',
    range: '70–84',
    badgeVariant: 'teal',
    tone: 'brand',
    label: 'Strong Progress',
    desc: 'Most healthy habits completed; minor slips with solid recovery.'
  },
  {
    grade: 'C',
    range: '55–69',
    badgeVariant: 'warning',
    tone: 'warning',
    label: 'Balanced Day',
    desc: 'Baseline consistency maintained, with clear areas to strengthen tomorrow.'
  },
  {
    grade: 'D',
    range: '40–54',
    badgeVariant: 'orange',
    tone: 'warning',
    label: 'Challenging Day',
    desc: 'Off-track on key habits; honest awareness is the first step to reset.'
  },
  {
    grade: 'F',
    range: '<40',
    badgeVariant: 'error',
    tone: 'danger',
    label: 'Reset & Rebuild',
    desc: 'A tough day without judgment. Tomorrow is a completely fresh page.'
  }
];

const MOOD_OPTIONS = [
  { value: 1, icon: Frown, label: 'Low' },
  { value: 2, icon: Meh, label: 'Meh' },
  { value: 3, icon: Smile, label: 'Good' },
  { value: 4, icon: Smile, label: 'Calm' },
  { value: 5, icon: Laugh, label: 'Great' }
];

const STEPS = [
  {
    num: '01',
    time: 'Evening · 60s',
    title: 'Daily Evening Check-in',
    desc: 'Open your clean daily log. Check off positive routines you maintained, acknowledge any slips, and record your mood in under a minute.'
  },
  {
    num: '02',
    time: 'Instant Calculation',
    title: 'Transparent Net Score & Grade',
    desc: 'Good habits add points, bad habits apply an honest penalty. Your net score (0–100) instantly maps to a clear letter grade (A–F) without vanity metrics.'
  },
  {
    num: '03',
    time: 'Long-term Momentum',
    title: 'Compound Habits & Replacement',
    desc: 'Monitor multi-day habit replacement windows, cultivate streaks that inspire genuine pride, and review 7-day and 30-day trajectory curves.'
  }
];

const NAV_LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#habits', label: 'Habits' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#grades', label: 'Grades' },
  { href: '#faq', label: 'FAQs' }
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Interactive Demo State
  const [demoGood, setDemoGood] = useState(['Morning Routine', 'Daily Prayer', 'Hydration']);
  const [demoBad, setDemoBad] = useState([]);
  const [demoMood, setDemoMood] = useState(4);

  // Calculate live demo score matching LifeTracker formula
  const demoScore = useMemo(() => {
    const totalGood = 8;
    const totalBad = 5;
    const goodDone = demoGood.length;
    const badDone = demoBad.length;

    const gs = (goodDone / totalGood) * 100;
    const bs = (badDone / totalBad) * 100;
    const score = Math.max(0, Math.min(100, Math.round(gs - bs * 0.5)));
    return score;
  }, [demoGood, demoBad]);

  const demoGrade = useMemo(() => {
    if (demoScore >= 85) return { grade: 'A', variant: 'success', label: 'Grade A' };
    if (demoScore >= 70) return { grade: 'B', variant: 'teal', label: 'Grade B' };
    if (demoScore >= 55) return { grade: 'C', variant: 'warning', label: 'Grade C' };
    if (demoScore >= 40) return { grade: 'D', variant: 'orange', label: 'Grade D' };
    return { grade: 'F', variant: 'error', label: 'Grade F' };
  }, [demoScore]);

  const toggleDemoGood = (label) => {
    setDemoGood((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const toggleDemoBad = (label) => {
    setDemoBad((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const resetDemo = () => {
    setDemoGood(['Morning Routine', 'Daily Prayer', 'Hydration']);
    setDemoBad([]);
    setDemoMood(4);
  };

  useEffect(() => {
    let last = false;

    const onScroll = () => {
      const y = window.scrollY;
      const next = last ? y > 12 : y > 30;

      if (next !== last) {
        last = next;
        setScrolled(next);
      }
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = (path) => {
    setMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--color-bg)] text-[var(--color-text)] transition-colors duration-200">
      <Seo title={DEFAULT_TITLE} description={DEFAULT_DESCRIPTION} path="/" />
      <JsonLd id="ld-webapp" data={buildWebAppJsonLd()} />
      <JsonLd id="ld-faq" data={buildFaqJsonLd()} />
      <JsonLd id="ld-org" data={buildOrganizationJsonLd()} />

      {/* ── HEADER NAVIGATION ─────────────────────────────────── */}
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-200 ${
          scrolled
            ? 'border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-sm'
            : 'border-b border-transparent bg-[var(--color-bg)]/80 backdrop-blur-xs'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex shrink-0 cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-left"
            aria-label="LifeTracker Home"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-brand-500)]/25 bg-[var(--color-brand-600)]/14 text-[var(--color-brand-400)]">
              <Leaf className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-semibold tracking-tight text-[var(--color-text)]">
              LifeTracker
            </span>
          </button>

          {/* Desktop Navigation Links (lg+ prevents 768px tablet overlap) */}
          <nav
            className="hidden items-center gap-1 lg:flex"
            aria-label="Landing Page Navigation"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] no-underline transition hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right Action Controls (lg+) */}
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            <IconButton
              icon={theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              tooltip={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
            />

            <Button
              label="Sign in"
              variant="ghost"
              size="md"
              onClick={() => go('/login')}
            />

            <Button
              label="Get Started"
              variant="primary"
              size="md"
              endContent={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => go('/register')}
            />
          </div>

          {/* Mobile & Tablet Menu Controls (<lg) */}
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <IconButton
              icon={theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              label="Toggle theme"
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
            />
            <IconButton
              icon={<Menu className="h-4 w-4" />}
              label="Open menu"
              variant="secondary"
              size="sm"
              onClick={() => setMenuOpen(true)}
            />
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Drawer */}
      <Drawer
        isOpen={menuOpen}
        onOpenChange={setMenuOpen}
        side="end"
        width={300}
        label="Navigation Menu"
      >
        <div className="flex h-full flex-col">
          <DrawerHeader
            title="LifeTracker"
            subtitle="Navigation"
            onOpenChange={setMenuOpen}
          />

          <nav className="flex flex-1 flex-col gap-1 py-2" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[var(--color-text-secondary)] no-underline transition hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <Divider className="my-3" />

          <div className="flex flex-col gap-2">
            <Button
              label="Create Free Account"
              variant="primary"
              size="lg"
              width="100%"
              onClick={() => go('/register')}
            />
            <Button
              label="Sign in"
              variant="secondary"
              size="lg"
              width="100%"
              onClick={() => go('/login')}
            />
          </div>
        </div>
      </Drawer>

      {/* ── HERO SECTION ────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden border-b border-[var(--color-border)] px-4 pb-20 pt-28 sm:px-6 sm:pb-24 sm:pt-32">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          {/* Left Column: Mission & CTAs */}
          <div className="text-center lg:text-left">
            <div className="mb-5 flex justify-center lg:justify-start">
              <Badge variant="teal" label="Mindful Lifestyle & Habit Tracking" />
            </div>

            <h1 className="mx-auto max-w-2xl font-display text-4xl font-semibold leading-[1.12] tracking-tight text-[var(--color-text)] sm:text-5xl lg:mx-0">
              Build better days with{' '}
              <span className="text-[var(--color-brand-400)]">
                calm, consistent habits.
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[var(--color-text-secondary)] sm:text-lg lg:mx-0">
              Log daily positive actions, stay conscious of slipping patterns, and watch your
              genuine net score and streaks grow. Replace bad habits through real multi-day progress — with no ads or social noise.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <Button
                label="Start Your Free Streak"
                variant="primary"
                size="lg"
                endContent={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                onClick={() => go('/register')}
              />

              <Button
                label="Sign in to Today's Log"
                variant="secondary"
                size="lg"
                onClick={() => go('/login')}
              />
            </div>

            {/* Credibility and Reassurance Trust Signals */}
            <div className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs font-medium text-[var(--color-text-muted)] lg:justify-start">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-brand-400)]" aria-hidden="true" />
                100% Free to use
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-brand-400)]" aria-hidden="true" />
                Private &amp; exportable data
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[var(--color-brand-400)]" aria-hidden="true" />
                No ads or vanity feeds
              </span>
            </div>
          </div>

          {/* Right Column: Live Interactive Demo Preview */}
          <div className="relative mx-auto w-full max-w-lg">
            <Card padding={5} elevation="low">
              {/* Card Header with Live Score Preview */}
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[var(--color-success)]" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Interactive Preview
                    </span>
                  </div>
                  <h2 className="mt-0.5 text-base font-semibold text-[var(--color-text)]">
                    Today&apos;s Evening Check-in
                  </h2>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="text-right">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Net Score
                    </div>
                    <div className="font-display text-xl font-bold leading-none text-[var(--color-brand-400)]">
                      {demoScore}
                    </div>
                  </div>
                  <Badge variant={demoGrade.variant} label={demoGrade.grade} />
                </div>
              </div>

              <Divider className="mb-4" />

              {/* Good Habits Interactive Toggles (1 col on 375px prevents truncation) */}
              <div className="mb-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--color-text)]">
                    Good Habits Completed
                  </span>
                  <span className="text-[11px] font-medium text-[var(--color-success)]">
                    +{demoGood.length * 12} pts earned
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {GOOD_HABITS.slice(0, 4).map((habit) => {
                    const isChecked = demoGood.includes(habit.label);
                    const HabitIcon = habit.icon;
                    return (
                      <button
                        key={habit.label}
                        type="button"
                        aria-pressed={isChecked}
                        onClick={() => toggleDemoGood(habit.label)}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                          isChecked
                            ? 'border-[var(--color-success)]/45 bg-[var(--color-success)]/10 text-[var(--color-text)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <HabitIcon
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isChecked ? 'text-[var(--color-success)]' : 'text-[var(--color-text-muted)]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{habit.label}</span>
                        </span>
                        <span
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            isChecked
                              ? 'border-[var(--color-success)] bg-[var(--color-success)] text-white'
                              : 'border-[var(--color-border)] bg-transparent'
                          }`}
                        >
                          {isChecked && <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Habits to Avoid Toggles */}
              <div className="mb-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--color-text)]">
                    Habits to Avoid (Honest Slips)
                  </span>
                  <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
                    {demoBad.length > 0 ? `-${demoBad.length * 10} penalty` : 'Clean day!'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {BAD_HABITS.slice(0, 2).map((habit) => {
                    const isChecked = demoBad.includes(habit.label);
                    const HabitIcon = habit.icon;
                    return (
                      <button
                        key={habit.label}
                        type="button"
                        aria-pressed={isChecked}
                        onClick={() => toggleDemoBad(habit.label)}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                          isChecked
                            ? 'border-[var(--color-danger)]/45 bg-[var(--color-danger)]/10 text-[var(--color-text)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <HabitIcon
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isChecked ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-muted)]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{habit.label}</span>
                        </span>
                        <span
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            isChecked
                              ? 'border-[var(--color-danger)] bg-[var(--color-danger)] text-white'
                              : 'border-[var(--color-border)] bg-transparent'
                          }`}
                        >
                          {isChecked && <X className="h-3 w-3 stroke-[3]" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mood Journal Mini Selector */}
              <div className="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3">
                <span className="text-xs font-semibold text-[var(--color-text)]">
                  Today&apos;s Mood
                </span>
                <div className="flex items-center gap-1" role="group" aria-label="Mood selector">
                  {MOOD_OPTIONS.map((m) => {
                    const MoodIcon = m.icon;
                    const active = demoMood === m.value;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => setDemoMood(m.value)}
                        aria-label={m.label}
                        aria-pressed={active}
                        title={m.label}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                          active
                            ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-600)]/15 text-[var(--color-brand-400)]'
                            : 'border-transparent text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]'
                        }`}
                      >
                        <MoodIcon className="h-4 w-4" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Card Footer with Reset helper */}
              <div className="mt-3.5 flex items-center justify-between pt-1 text-xs text-[var(--color-text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-[var(--color-warning)]" aria-hidden="true" />
                  <strong>14-day streak</strong> on Daily Prayer
                </span>
                <Button
                  label="Reset"
                  variant="ghost"
                  size="sm"
                  icon={<RotateCcw className="h-3 w-3" aria-hidden="true" />}
                  onClick={resetDemo}
                />
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* ── DESIGN THESIS / CALM QUOTE CALLOUT ─────────────────── */}
      <section className="border-b border-[var(--color-border)] bg-[var(--color-surface)]/30 px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-4xl text-center">
          <p className="font-display text-lg font-medium text-[var(--color-text)] sm:text-xl">
            &ldquo;Consistency is not about flawless perfection. It is about honest awareness every evening.&rdquo;
          </p>
          <p className="mt-2 text-xs text-[var(--color-text-muted)] sm:text-sm">
            LifeTracker pairs positive routines with negative habit replacement, producing genuine accountability without guilt.
          </p>
        </div>
      </section>

      {/* ── BENTO FEATURES SHOWCASE ───────────────────────────── */}
      <section
        id="features"
        className="scroll-mt-24 border-b border-[var(--color-border)] px-4 py-20 sm:px-6"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 text-center">
            <div className="mb-3 flex justify-center">
              <Badge variant="teal" label="Designed for Honest Consistency" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-[var(--color-text)] sm:text-3xl">
              Everything built for real personal transformation
            </h2>
            <p className="mx-auto mt-2.5 max-w-xl text-sm text-[var(--color-text-secondary)]">
              No bloated gamification or vanity badges. Only the tools that genuinely help you reflect and compound better habits.
            </p>
          </div>

          {/* Asymmetrical Bento Grid */}
          <div className="grid gap-5 md:grid-cols-3">
            {/* Spotlight Feature 1 */}
            <Card padding={6} className="flex flex-col justify-between md:col-span-2">
              <div>
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-brand-600)]/15 text-[var(--color-brand-400)]">
                  <Calculator className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-semibold text-[var(--color-text)] sm:text-xl">
                  The Dual Habit Balance Engine
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                  Most trackers only measure what you checked off. LifeTracker measures both sides:
                  good habits elevate your score, while slipped bad habits apply an honest penalty. The resulting net score reflects your true day.
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[var(--color-success)]" />
                  <span className="font-medium text-[var(--color-text)]">Completed Good Habits</span>
                  <Badge variant="success" label="+100% max" />
                </div>
                <div className="text-[var(--color-text-muted)]">—</div>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[var(--color-danger)]" />
                  <span className="font-medium text-[var(--color-text)]">Bad Habit Penalty</span>
                  <Badge variant="error" label="-50% weight" />
                </div>
                <div className="text-[var(--color-text-muted)]">=</div>
                <span className="font-bold text-[var(--color-brand-400)]">Authentic Net Grade</span>
              </div>
            </Card>

            {/* Spotlight Feature 2 */}
            <Card padding={6} className="flex flex-col justify-between">
              <div>
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-brand-600)]/15 text-[var(--color-brand-400)]">
                  <RefreshCw className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-semibold text-[var(--color-text)]">
                  Habit Replacement
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                  Willpower alone is fragile. LifeTracker lets you link one bad habit to a constructive substitute, evaluating progress over a rolling multi-day window.
                </p>
              </div>

              <div className="mt-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-xs">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                  Active Replacement Pair
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-[var(--color-text)]">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Smartphone className="h-3.5 w-3.5 shrink-0 text-[var(--color-danger)]" aria-hidden="true" />
                    <span className="truncate">Screen Time</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-400)]" aria-hidden="true" />
                  <span className="inline-flex items-center gap-1.5 truncate font-semibold text-[var(--color-brand-400)]">
                    <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Reading</span>
                  </span>
                </div>
              </div>
            </Card>

            {/* Feature 3 */}
            <Card padding={6}>
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-brand-600)]/15 text-[var(--color-brand-400)]">
                <Smile className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-base font-semibold text-[var(--color-text)]">
                Mood &amp; Reflection Journal
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                Track how daily habits correlate with your peace of mind. Add optional notes to capture thoughts, gratitude, or daily obstacles.
              </p>
            </Card>

            {/* Feature 4 */}
            <Card padding={6}>
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-brand-600)]/15 text-[var(--color-brand-400)]">
                <Flame className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-base font-semibold text-[var(--color-text)]">
                Streak Motivation Without Anxiety
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                Watch streaks grow for each individual habit. Receive timely gentle reminders so you maintain momentum without burnout.
              </p>
            </Card>

            {/* Feature 5 */}
            <Card padding={6}>
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-brand-600)]/15 text-[var(--color-brand-400)]">
                <BarChart3 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-base font-semibold text-[var(--color-text)]">
                7 &amp; 30-Day Trends &amp; Export
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                Clean visual charts illustrate your trajectory over weeks. Export your entire history to JSON, CSV, or PDF anytime for complete data ownership.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* ── HABITS SHOWCASE SECTION ───────────────────────────── */}
      <section
        id="habits"
        className="scroll-mt-24 border-b border-[var(--color-border)] bg-[var(--color-surface)]/40 px-4 py-20 sm:px-6"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 text-center">
            <div className="mb-3 flex justify-center">
              <Badge variant="teal" label="Curated Daily Catalog" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-[var(--color-text)] sm:text-3xl">
              What you track and improve every day
            </h2>
            <p className="mx-auto mt-2 text-sm text-[var(--color-text-secondary)]">
              Pre-configured with core Islamic lifestyle and productivity habits, plus full support for custom habits.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Good Habits Card */}
            <Card padding={6}>
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-[var(--color-success)]">
                    Good Habits to Strengthen
                  </h3>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    Contributes positive points to your daily score
                  </p>
                </div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-success)]/12 text-[var(--color-success)]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {GOOD_HABITS.map((h) => {
                  const HabitIcon = h.icon;
                  return (
                    <div
                      key={h.label}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-text)]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <HabitIcon className="h-4 w-4 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
                        <span className="truncate text-xs font-medium sm:text-sm">{h.label}</span>
                      </div>
                      <Badge variant="neutral" label={h.category} />
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Bad Habits Card */}
            <Card padding={6}>
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-[var(--color-danger)]">
                    Habits to Acknowledge &amp; Overcome
                  </h3>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    Brings awareness to patterns you want to reduce
                  </p>
                </div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-danger)]/12 text-[var(--color-danger)]">
                  <Flame className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {BAD_HABITS.map((h) => {
                  const HabitIcon = h.icon;
                  return (
                    <div
                      key={h.label}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-text)]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <HabitIcon className="h-4 w-4 shrink-0 text-[var(--color-danger)]" aria-hidden="true" />
                        <span className="truncate text-xs font-medium sm:text-sm">{h.label}</span>
                      </div>
                      <Badge variant="neutral" label={h.impact} />
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-xs text-[var(--color-text-secondary)]">
                <Sparkles className="h-5 w-5 shrink-0 text-[var(--color-brand-400)]" aria-hidden="true" />
                <span>
                  <strong>Need custom tracking?</strong> You can add unlimited custom good and bad habits (e.g. gym splits, language lessons, fasting) in your settings.
                </span>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS (3-STEP TIMELINE) ────────────────────── */}
      <section
        id="how-it-works"
        className="scroll-mt-24 border-b border-[var(--color-border)] px-4 py-20 sm:px-6"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-14 text-center">
            <div className="mb-3 flex justify-center">
              <Badge variant="teal" label="A 60-Second Daily Rhythm" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-[var(--color-text)] sm:text-3xl">
              How LifeTracker works
            </h2>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              No complicated onboarding or tedious spreadsheets. Three simple steps each day.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <Card key={s.num} padding={6} className="flex flex-col justify-between">
                <div>
                  <div className="mb-5 flex items-center justify-between">
                    <span className="font-display text-2xl font-bold text-[var(--color-brand-400)]">
                      {s.num}
                    </span>
                    <Badge
                      variant="neutral"
                      icon={<Clock className="h-3 w-3" aria-hidden="true" />}
                      label={s.time}
                    />
                  </div>

                  <h3 className="font-display text-base font-semibold text-[var(--color-text)]">
                    {s.title}
                  </h3>

                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                    {s.desc}
                  </p>
                </div>

                <div>
                  <Divider className="my-5" />
                  <p className="text-xs font-semibold text-[var(--color-brand-400)]">
                    Step {s.num} of 03
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ── DAILY GRADE SYSTEM EXPLANATION ─────────────────────── */}
      <section
        id="grades"
        className="scroll-mt-24 border-b border-[var(--color-border)] bg-[var(--color-surface)]/30 px-4 py-20 sm:px-6"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-10 text-center">
            <div className="mb-3 flex justify-center">
              <Badge variant="teal" label="Transparent Evaluation" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-[var(--color-text)] sm:text-3xl">
              Daily Grade Breakdown (A–F)
            </h2>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              Every day earns an honest letter grade based on your net score. No hidden calculations.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {GRADES.map((g) => (
              <Card key={g.grade} padding={5}>
                <div className="flex items-baseline justify-between">
                  <span
                    className={`font-display text-3xl font-bold ${
                      g.tone === 'success'
                        ? 'text-[var(--color-success)]'
                        : g.tone === 'brand'
                          ? 'text-[var(--color-brand-400)]'
                          : g.tone === 'warning'
                            ? 'text-[var(--color-warning)]'
                            : 'text-[var(--color-danger)]'
                    }`}
                  >
                    {g.grade}
                  </span>
                  <Badge variant={g.badgeVariant} label={`${g.range} pts`} />
                </div>

                <h3 className="mt-3 text-xs font-bold uppercase tracking-wider text-[var(--color-text)]">
                  {g.label}
                </h3>

                <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                  {g.desc}
                </p>
              </Card>
            ))}
          </div>

          <p className="mt-8 flex items-center justify-center gap-2 text-center text-xs text-[var(--color-text-muted)]">
            <Lightbulb className="h-4 w-4 shrink-0 text-[var(--color-brand-400)]" aria-hidden="true" />
            <span>
              Remember: A grade is simply data, not a moral judgment. Use low-score days to identify triggers and bounce back immediately.
            </span>
          </p>
        </div>
      </section>

      {/* ── FREQUENTLY ASKED QUESTIONS (ACCORDION) ─────────────── */}
      <section
        id="faq"
        className="scroll-mt-24 border-b border-[var(--color-border)] px-4 py-20 sm:px-6"
        aria-labelledby="faq-heading"
      >
        <div className="mx-auto max-w-4xl">
          <div className="mb-12 text-center">
            <div className="mb-3 flex justify-center">
              <Badge variant="teal" label="Clear & Honest Answers" />
            </div>
            <h2
              id="faq-heading"
              className="font-display text-2xl font-semibold text-[var(--color-text)] sm:text-3xl"
            >
              Frequently asked questions
            </h2>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              Everything you need to know about the scores, privacy, and habit replacement methodology.
            </p>
          </div>

          <Card padding={2}>
            <CollapsibleGroup hasDividers>
              {LANDING_FAQS.map((item) => (
                <Collapsible
                  key={item.question}
                  value={item.question}
                  trigger={
                    <span className="text-sm font-semibold text-[var(--color-text)]">
                      {item.question}
                    </span>
                  }
                >
                  <p className="text-sm leading-relaxed text-[var(--color-text-secondary)]">
                    {item.answer}
                  </p>
                </Collapsible>
              ))}
            </CollapsibleGroup>
          </Card>
        </div>
      </section>

      {/* ── FINAL CALL TO ACTION ──────────────────────────────── */}
      <section className="px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <Card variant="teal" padding={8} className="text-center">
            <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--color-brand-500)]/25 bg-[var(--color-brand-600)]/15 text-[var(--color-brand-400)]">
              <Leaf className="h-6 w-6" aria-hidden="true" />
            </span>

            <h2 className="font-display text-2xl font-semibold text-[var(--color-text)] sm:text-4xl">
              Start building peaceful, disciplined days
            </h2>

            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-base">
              Join individuals tracking their daily habits, spiritual routines, and personal growth with clarity and purpose.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button
                label="Create Free Account"
                variant="primary"
                size="lg"
                endContent={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                onClick={() => go('/register')}
              />

              <Button
                label="Sign in to Your Account"
                variant="secondary"
                size="lg"
                onClick={() => go('/login')}
              />
            </div>
          </Card>
        </div>
      </section>

      {/* ── FOOTER ────────────────────────────────────────────── */}
      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]/40 px-4 py-12 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 text-center sm:flex-row sm:text-left">
          <div>
            <div className="flex items-center justify-center gap-2 sm:justify-start">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--color-brand-600)]/15 text-[var(--color-brand-400)]">
                <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="font-display text-sm font-semibold text-[var(--color-text)]">
                LifeTracker
              </span>
            </div>
            <p className="mt-2 text-xs text-[var(--color-text-muted)]">
              Daily habit tracking, net scoring, and habit replacement for mindful progress.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-[var(--color-text-secondary)]">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="no-underline transition hover:text-[var(--color-brand-400)]"
              >
                {item.label}
              </a>
            ))}
          </div>

          <Button
            label="Back to top"
            variant="secondary"
            size="sm"
            endContent={<ArrowRight className="h-3.5 w-3.5 -rotate-90" aria-hidden="true" />}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          />
        </div>

        <Divider className="mx-auto my-8 max-w-6xl" />

        <div className="mx-auto max-w-6xl text-center text-xs text-[var(--color-text-muted)]">
          &copy; {new Date().getFullYear()} LifeTracker. Built for calm and consistent days.
        </div>
      </footer>
    </div>
  );
}
