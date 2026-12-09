import { useEffect, useState, useMemo } from 'react';
import {
  Flame,
  ArrowRight,
  RefreshCw,
  Lightbulb,
  Medal,
  Target,
  LayoutDashboard,
  LineChart,
  Sparkles,
  CalendarDays
} from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { TabList, Tab } from '@astryxdesign/core/TabList';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Divider } from '@astryxdesign/core/Divider';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { EmptyState } from '@astryxdesign/core/EmptyState';

import { useAuth } from '../contexts/AuthContext';
import { getDateKey, normalizeTimeZone } from '../utils/dateKey';
import { getDashboard } from '../api/analyticsAPI';

import MissedDayBanner from '../components/ui/MissedDayBanner';
import CollapsibleSection from '../components/ui/CollapsibleSection';
import ShareWeeklyCard from '../components/ShareWeeklyCard';
import PersonalFocusCard from '../components/PersonalFocusCard';
import WeekdayPatternCard from '../components/WeekdayPatternCard';
import MoodHabitCard from '../components/MoodHabitCard';
import CustomHabitInsightsCard from '../components/CustomHabitInsightsCard';
import PrayerSummaryCard from '../components/PrayerSummaryCard';
import StreakAtRiskCard from '../components/StreakAtRiskCard';
import { buildStreakAtRisk } from '../utils/streakAtRisk';
import ReplacementFocusCard from '../components/ReplacementFocusCard';
import { buildReplacementFocus } from '../utils/replacementFocus';
import StreakVisualization from '../components/StreakVisualization';
import DailyFocusBlock from '../components/DailyFocusBlock';
import DailyRitualCard from '../components/DailyRitualCard';
import ActiveReplacementStrip from '../components/ActiveReplacementStrip';
import TimeAmbient from '../components/TimeAmbient';
import ActivityHeatmap from '../components/ActivityHeatmap';

const TABS = [
  { id: 'today', label: 'Today', icon: Target },
  { id: 'progress', label: 'Progress', icon: LineChart },
  { id: 'insights', label: 'Insights', icon: Sparkles }
];

const GRADE_COLORS = {
  A: 'var(--color-success)',
  B: '#84cc16',
  C: 'var(--color-warning)',
  D: '#f97316',
  F: 'var(--color-danger)'
};

const GRADE_BADGE_VARIANT = {
  A: 'success',
  B: 'green',
  C: 'warning',
  D: 'orange',
  F: 'error'
};

function rateColor(rate) {
  if (rate >= 70) return 'var(--color-success)';
  if (rate >= 45) return 'var(--color-warning)';
  return 'var(--color-danger)';
}

function rateVariant(rate) {
  if (rate >= 70) return 'success';
  if (rate >= 45) return 'warning';
  return 'error';
}

/* Tonal tile for use inside an existing panel (no nested borders). */
function StatCard({ label, value, sub, valueColor }) {
  return (
    <div className="rounded-xl bg-[var(--color-bg)]/50 p-3.5">
      <p className="text-xs font-medium text-[var(--color-text-muted)]">
        {label}
      </p>

      <p
        className="mt-1.5 font-display text-2xl font-semibold tracking-tight"
        style={{ color: valueColor || 'var(--color-text)' }}
      >
        {value}
      </p>

      {sub && (
        <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
          {sub}
        </p>
      )}
    </div>
  );
}

function readTab() {
  try {
    const storedTab = localStorage.getItem('lt-dashboard-tab');

    if (
      storedTab === 'today' ||
      storedTab === 'progress' ||
      storedTab === 'insights'
    ) {
      return storedTab;
    }
  } catch {
    /* Ignore unavailable localStorage */
  }

  return 'today';
}

function SectionHeading({ id, title, subtitle }) {
  return (
    <div className="mb-3">
      <h2 id={id} className="text-sm font-semibold text-[var(--color-text)]">
        {title}
      </h2>

      {subtitle && (
        <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
          {subtitle}
        </p>
      )}
    </div>
  );
}

function LoadingDashboard() {
  return (
    <div className="space-y-5" role="status" aria-busy="true">
      <span className="sr-only">Loading your dashboard…</span>

      <div className="space-y-2.5 pb-2">
        <Skeleton width={160} height={12} radius={1} index={0} />
        <Skeleton width={240} height={32} radius={2} index={1} />
        <Skeleton width={180} height={16} radius={1} index={2} />
      </div>

      <Divider />

      <div className="flex gap-3">
        <Skeleton width={96} height={32} radius={2} index={3} />
        <Skeleton width={96} height={32} radius={2} index={4} />
        <Skeleton width={96} height={32} radius={2} index={5} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card padding={4} className="lg:col-span-3">
          <div className="space-y-3">
            <Skeleton width="45%" height={18} radius={1} index={6} />
            <Skeleton width="100%" height={180} radius={3} index={7} />
          </div>
        </Card>
        <Card padding={4} className="lg:col-span-2">
          <div className="space-y-3">
            <Skeleton width="50%" height={18} radius={1} index={8} />
            <Skeleton width="100%" height={180} radius={3} index={9} />
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();

  const currentDate = new Date();
  const timeZone = normalizeTimeZone(user?.timezone);
  const todayDateKey = getDateKey(currentDate, timeZone);
  const formattedDate = currentDate.toLocaleDateString('en-PK', {
    timeZone,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const [tab, setTab] = useState(readTab);
  const [today, setToday] = useState(null);
  const [weekly, setWeekly] = useState([]);
  const [monthly, setMonthly] = useState(null);
  const [streaks, setStreaks] = useState({});
  const [customStreaks, setCustomStreaks] = useState({});
  const [scheduled, setScheduled] = useState({});
  const [overallStreak, setOverallStreak] = useState(0);
  const [pairs, setPairs] = useState([]);
  const [insight, setInsight] = useState(null);
  const [records, setRecords] = useState(null);
  const [personalFocus, setPersonalFocus] = useState(null);
  const [weekdayPattern, setWeekdayPattern] = useState(null);
  const [moodHabitPattern, setMoodHabitPattern] = useState(null);
  const [customHabitInsights, setCustomHabitInsights] = useState(null);
  const [prayerSummary, setPrayerSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await getDashboard();
        const payload = res.data?.data ?? res.data ?? {};

        setToday(payload.today || null);
        setWeekly(payload.weekly || []);
        setMonthly(payload.monthly || null);

        const streakData = payload.streaks || {};

        setStreaks(streakData.streaks || {});
        setCustomStreaks(streakData.customStreaks || {});
        setScheduled(streakData.scheduled || {});
        setOverallStreak(streakData.overallStreak || 0);

        setPairs(Array.isArray(payload.pairs) ? payload.pairs : []);

        const insights = payload.insights || {};

        setInsight(insights.insight || null);
        setRecords(insights.records || null);
        setPersonalFocus(insights.personalFocus || null);
        setWeekdayPattern(insights.weekdayPattern || null);
        setMoodHabitPattern(insights.moodHabitPattern || null);
        setCustomHabitInsights(insights.customHabitInsights || null);
        setPrayerSummary(insights.prayerSummary || null);
      } catch (err) {
        console.error('[dashboard] aggregate failed', err);
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const streakRisk = useMemo(
    () =>
      buildStreakAtRisk({
        today,
        overallStreak,
        streaks,
        customStreaks
      }),
    [today, overallStreak, streaks, customStreaks]
  );

  const replacementFocus = useMemo(
    () => buildReplacementFocus(pairs),
    [pairs]
  );

  const selectTab = (id) => {
    setTab(id);

    try {
      localStorage.setItem('lt-dashboard-tab', id);
    } catch {
      /* Ignore unavailable localStorage */
    }
  };

  const avgSuccess = pairs.length
    ? Math.round(
        pairs.reduce(
          (sum, pair) => sum + (pair.stats?.successRate || 0),
          0
        ) / pairs.length
      )
    : 0;

  const topPairs = [...pairs]
    .sort(
      (a, b) =>
        (b.stats?.successRate || 0) -
        (a.stats?.successRate || 0)
    )
    .slice(0, 3);

  if (loading) {
    return <LoadingDashboard />;
  }

  const todayScore = today?.netScore ?? null;
  const todayGrade = today?.grade ?? null;
  const firstName = user?.name?.split(' ')[0] || 'there';

  return (
    <div className="dashboard-page space-y-5">
      {/* DASHBOARD WELCOME HEADER */}
      <header className="flex flex-col gap-4 pb-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.13em] text-[var(--color-brand-400)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-brand-400)]" />
            <span>Your personal dashboard</span>
          </div>

          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--color-text)] sm:text-3xl">
            Welcome back, {firstName}
          </h1>

          <p className="mt-1.5 flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <CalendarDays className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]" aria-hidden="true" />
            <span>{formattedDate}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
          {!loadError && (
            <Badge
              variant="neutral"
              icon={<Flame className="h-3.5 w-3.5 text-[var(--color-brand-400)]" aria-hidden="true" />}
              label={`${overallStreak} day streak`}
            />
          )}

          <Button
            href="/log"
            label={today ? "Edit today's log" : 'Log today'}
            variant="primary"
            size="md"
            endContent={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
          />
        </div>
      </header>

      <Divider />

      {/* LOAD ERROR — avoids showing empty data as if it were real */}
      {loadError && (
        <Banner
          status="error"
          role="alert"
          title="We couldn't load your latest data"
          description="What you see below may be missing or out of date. Check your connection and try again."
          endContent={
            <Button
              label="Reload"
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => window.location.reload()}
            />
          }
        />
      )}

      {/* TIME AND DAILY STATUS */}
      <TimeAmbient />

      {!loadError && (
        <>
          <MissedDayBanner
            hasLoggedToday={!!today}
            overallStreak={overallStreak}
            hasHistory={(monthly?.totalEntries ?? 0) > 0}
          />

          <StreakAtRiskCard
            primary={streakRisk.primary}
            items={streakRisk.items}
          />
        </>
      )}

      {/* DASHBOARD NAVIGATION */}
      <TabList
        role="tablist"
        aria-label="Dashboard sections"
        value={tab}
        onChange={selectTab}
        hasDivider
        size="md"
      >
        {TABS.map(({ id, label, icon: Icon }) => (
          <Tab
            key={id}
            value={id}
            label={label}
            icon={<Icon className="h-4 w-4" aria-hidden="true" />}
            panelId={`dashboard-panel-${id}`}
          />
        ))}
      </TabList>

      {/* ================= TODAY TAB ================= */}
      {tab === 'today' && (
        <div
          id="dashboard-panel-today"
          role="tabpanel"
          className="space-y-4"
        >
          <div className="grid min-w-0 gap-4 lg:grid-cols-5 lg:items-start">
            {/* MAIN CONTENT */}
            <div className="order-2 min-w-0 space-y-4 lg:order-1 lg:col-span-3">
              <DailyFocusBlock />
              <DailyRitualCard />

              {today && (
                <div className="flex justify-end">
                  <Button
                    href="/log"
                    label="Edit today's log"
                    variant="secondary"
                    size="sm"
                    endContent={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  />
                </div>
              )}
            </div>

            {/* DAILY OVERVIEW */}
            <div className="order-1 min-w-0 space-y-4 lg:order-2 lg:col-span-2">
              {!today && !loadError && (
                <Card variant="teal" padding={5} aria-labelledby="no-log-title">
                  <h2
                    id="no-log-title"
                    className="font-display text-lg font-semibold text-[var(--color-text)]"
                  >
                    No log yet today
                  </h2>

                  <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[var(--color-text-secondary)]">
                    Two minutes. Check what you did — good and bad — then
                    close the day honestly.
                  </p>

                  <div className="mt-4">
                    <Button
                      href="/log"
                      label="Log today"
                      variant="primary"
                      size="md"
                      endContent={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                    />
                  </div>
                </Card>
              )}

              {today && (
                <section aria-labelledby="today-overview-title">
                  <SectionHeading
                    id="today-overview-title"
                    title="Today's overview"
                    subtitle="A quick look at your performance"
                  />

                  <Card padding={0}>
                    {/* Lead metric */}
                    <div className="flex items-end justify-between gap-4 p-4 sm:p-5">
                      <div>
                        <p className="lt-section-label">Today's score</p>

                        <p
                          className="mt-1 font-display text-5xl font-semibold tracking-tight"
                          style={{
                            color:
                              GRADE_COLORS[todayGrade] || 'var(--color-text)'
                          }}
                        >
                          {todayScore ?? '—'}
                        </p>
                      </div>

                      {todayGrade && (
                        <Badge
                          variant={GRADE_BADGE_VARIANT[todayGrade] || 'neutral'}
                          label={`Grade ${todayGrade}`}
                        />
                      )}
                    </div>

                    <Divider />

                    {/* Supporting metrics */}
                    <dl className="divide-y divide-[var(--color-border)]">
                      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
                        <dt className="text-sm text-[var(--color-text-secondary)]">
                          Monthly average
                          <span className="block text-xs text-[var(--color-text-muted)]">
                            {monthly?.totalEntries ?? 0} entries
                          </span>
                        </dt>
                        <dd className="font-display text-lg font-semibold text-[var(--color-text)]">
                          {monthly?.avgScore ?? '—'}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
                        <dt className="text-sm text-[var(--color-text-secondary)]">
                          Average mood
                          <span className="block text-xs text-[var(--color-text-muted)]">
                            Out of 5.0
                          </span>
                        </dt>
                        <dd className="font-display text-lg font-semibold text-[var(--color-text)]">
                          {monthly?.avgMood ?? '—'}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
                        <dt className="text-sm text-[var(--color-text-secondary)]">
                          Best day
                          <span className="block text-xs text-[var(--color-text-muted)]">
                            This month
                          </span>
                        </dt>
                        <dd className="font-display text-lg font-semibold text-[var(--color-text)]">
                          {monthly?.bestDay
                            ? new Date(
                                monthly.bestDay + 'T12:00:00'
                              ).toLocaleDateString('en-PK', {
                                month: 'short',
                                day: 'numeric'
                              })
                            : '—'}
                        </dd>
                      </div>
                    </dl>
                  </Card>
                </section>
              )}

              <ActiveReplacementStrip pairs={pairs} />
            </div>
          </div>
        </div>
      )}

      {/* ================= PROGRESS TAB ================= */}
      {tab === 'progress' && (
        <div
          id="dashboard-panel-progress"
          role="tabpanel"
          className="space-y-4"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                This week’s progress
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Scores, streaks, and a short written review
              </p>
            </div>

            <Button
              href="/review"
              label="Weekly review & reflection"
              variant="ghost"
              size="sm"
              endContent={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
            />
          </div>

          {/* STREAK OVERVIEW */}
          <Card variant="teal" padding={5} aria-label="Overall logging streak">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="lt-section-label">Overall logging streak</p>

                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  Consecutive days you've logged
                </p>
              </div>

              <p className="flex shrink-0 items-baseline gap-1.5">
                <span className="font-display text-4xl font-semibold tracking-tight text-[var(--color-brand-400)]">
                  {overallStreak}
                </span>

                <span className="text-sm text-[var(--color-text-secondary)]">
                  days
                </span>
              </p>
            </div>
          </Card>

          {/* WEEKLY PERFORMANCE */}
          {weekly.length > 0 && (
            <Card padding={5}>
              <SectionHeading
                title="This week"
                subtitle="Your daily performance at a glance"
              />

              <ul className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {weekly.map((day) => {
                  const isToday = day.date === todayDateKey;

                  const label = new Date(
                    day.date + 'T12:00:00'
                  ).toLocaleDateString('en-PK', {
                    weekday: 'short'
                  });

                  return (
                    <li
                      key={day.date}
                      aria-current={isToday ? 'date' : undefined}
                      className={`rounded-xl px-1 py-2.5 text-center ${
                        isToday
                          ? 'bg-[var(--color-brand-600)]/10 ring-1 ring-inset ring-[var(--color-brand-500)]'
                          : 'bg-[var(--color-bg)]/50'
                      }`}
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                        {label}
                      </p>

                      <p
                        className="mt-1.5 font-display text-base font-semibold sm:text-lg"
                        style={{
                          color: day.grade
                            ? GRADE_COLORS[day.grade]
                            : 'var(--color-text-muted)'
                        }}
                      >
                        {day.netScore ?? '—'}
                      </p>

                      <p className="mt-0.5 text-[11px] text-[var(--color-text-secondary)]">
                        {day.grade ?? '—'}
                      </p>

                      {isToday && (
                        <div className="mx-auto mt-1.5 h-1 w-4 rounded-full bg-[var(--color-brand-400)]" />
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          {/* WEEKLY SHARE */}
          <ShareWeeklyCard
            userName={user?.name}
            overallStreak={overallStreak}
            weekly={weekly}
          />

          {/* ACTIVITY HEATMAP — renders its own card + heading */}
          <ActivityHeatmap weeks={53} />

          {/* STREAK VISUALIZATION */}
          <CollapsibleSection
            title="Streak visualization"
            subtitle="Week activity + habit bars"
            icon={LayoutDashboard}
            defaultOpen={false}
            storageKey="lt-collapse-streak-viz"
          >
            <StreakVisualization
              weekly={weekly}
              streaks={streaks}
              customStreaks={customStreaks}
              scheduled={scheduled}
              overallStreak={overallStreak}
            />
          </CollapsibleSection>
        </div>
      )}

      {/* ================= INSIGHTS TAB ================= */}
      {tab === 'insights' && (
        <div
          id="dashboard-panel-insights"
          role="tabpanel"
          className="space-y-4"
        >
          {/* PERSONALIZED INSIGHTS */}
          <ReplacementFocusCard focus={replacementFocus} />

          <PersonalFocusCard focus={personalFocus} />

          <WeekdayPatternCard pattern={weekdayPattern} />

          <MoodHabitCard pattern={moodHabitPattern} />

          <CustomHabitInsightsCard data={customHabitInsights} />

          <PrayerSummaryCard summary={prayerSummary} />

          {insight && (
            <Card variant="teal" padding={5}>
              <div className="flex items-start gap-3">
                <Lightbulb
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-400)]"
                  aria-hidden="true"
                />

                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[var(--color-text)]">
                    {insight.title || 'Personal insight'}
                  </h2>

                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                    {insight.message}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* PERSONAL RECORDS */}
          <CollapsibleSection
            title="Personal records"
            subtitle="Longest streak, best score, milestones"
            icon={Medal}
            defaultOpen={false}
            storageKey="lt-collapse-records"
          >
            {records && records.totalEntries > 0 ? (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard
                  label="Longest streak"
                  value={records.longestStreak}
                  sub="Days"
                />

                <StatCard
                  label="Best score"
                  value={records.bestScore ?? '—'}
                />

                <StatCard
                  label="Most habits / day"
                  value={records.mostHabitsInDay ?? '—'}
                />

                <StatCard
                  label="First A grade"
                  value={
                    records.firstAGradeDate
                      ? new Date(
                          records.firstAGradeDate + 'T12:00:00'
                        ).toLocaleDateString('en-PK', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })
                      : '—'
                  }
                />
              </div>
            ) : (
              <EmptyState
                isCompact
                icon={<Medal className="h-6 w-6" aria-hidden="true" />}
                title="No records yet"
                description="Keep logging to unlock personal records."
              />
            )}
          </CollapsibleSection>

          {/* HABIT REPLACEMENTS */}
          <CollapsibleSection
            title="Habit replacements"
            subtitle="Window progress — independent of today's letter grade"
            icon={RefreshCw}
            defaultOpen={true}
            storageKey="lt-collapse-replacements"
          >
            <div className="mb-4 flex justify-end">
              <Button
                href="/replacements"
                label="View all"
                variant="ghost"
                size="sm"
                endContent={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            </div>

            {pairs.length === 0 ? (
              <EmptyState
                isCompact
                icon={<RefreshCw className="h-6 w-6" aria-hidden="true" />}
                title="No pairs yet"
                description="Pair a habit you want to replace with a positive alternative."
                actions={
                  <Button
                    href="/replacements"
                    label="Create one"
                    variant="secondary"
                    size="sm"
                  />
                }
              />
            ) : (
              <div className="space-y-5">
                {/* AVERAGE SUCCESS RATE */}
                <div>
                  <p className="lt-section-label">Average success rate</p>

                  <p
                    className="mb-2 mt-1 font-display text-3xl font-semibold"
                    style={{ color: rateColor(avgSuccess) }}
                  >
                    {avgSuccess}%
                  </p>

                  <ProgressBar
                    value={Math.min(100, Math.max(0, avgSuccess))}
                    max={100}
                    label="Average success rate"
                    isLabelHidden
                    variant={rateVariant(avgSuccess)}
                  />
                </div>

                {/* TOP REPLACEMENT PAIRS */}
                <div>
                  <p className="lt-section-label">Top performing pairs</p>

                  <ul className="mt-2 divide-y divide-[var(--color-border)]">
                    {topPairs.map((pair) => {
                      const successRate = pair.stats?.successRate || 0;

                      return (
                        <li
                          key={pair._id || pair.id}
                          className="py-3 last:pb-0"
                        >
                          <div className="mb-2 flex items-baseline justify-between gap-3">
                            <p className="min-w-0 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                              {pair.badHabitLabel ||
                                pair.badHabitName ||
                                pair.badHabit ||
                                'Bad'}{' '}
                              <span className="text-[var(--color-brand-400)]">
                                →
                              </span>{' '}
                              {pair.goodHabitLabel ||
                                pair.goodHabitName ||
                                pair.goodHabit ||
                                'Good'}
                            </p>

                            <p
                              className="shrink-0 font-display text-lg font-semibold"
                              style={{ color: rateColor(successRate) }}
                            >
                              {pair.stats?.successRate ?? 0}%
                            </p>
                          </div>

                          <ProgressBar
                            value={Math.min(100, Math.max(0, successRate))}
                            max={100}
                            label="Success rate"
                            isLabelHidden
                            variant={rateVariant(successRate)}
                          />
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            )}
          </CollapsibleSection>
        </div>
      )}
    </div>
  );
}