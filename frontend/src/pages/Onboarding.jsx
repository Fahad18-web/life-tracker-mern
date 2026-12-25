import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Leaf, ArrowRight, Check, X } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Banner } from '@astryxdesign/core/Banner';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { SelectableCard } from '@astryxdesign/core/SelectableCard';
import { Stepper, Step } from '@astryxdesign/core/Stepper';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { createPair } from '../api/habitReplacementAPI';
import { createCustomHabit } from '../api/customHabitsAPI';
import { updatePrefs } from '../api/authAPI';
import { completeOnboarding } from '../api/userAPI';
import { useAuth } from '../contexts/AuthContext';
import { GOOD_HABITS, BAD_HABITS } from '../utils/habitCatalog';
import { resolveHabitIcon } from '../utils/habitIcons';
import { toggleKey, selectionFromChoice } from '../utils/trackedHabits';
import {
  MAX_ONBOARDING_CUSTOM, addCustomDraft, removeCustomDraft, canContinueFromHabits,
  pairOptions, canOfferPair, keepOrFirst
} from '../utils/onboardingPlan';

const STEPS = ['Welcome', 'Habits', 'Replace', 'Log'];
const DEFAULT_GOOD = ['morning', 'exercise', 'reading', 'prayer'];
const DEFAULT_BAD = ['social', 'procrastination', 'late'];

function HabitPicker({ title, items, chosen, onToggle, variant }) {
  return (
    <VStack gap={2}>
      <Text type="label" color="secondary">{title}</Text>
      <HStack gap={2} wrap>
        {items.map((h) => {
          const HabitIcon = resolveHabitIcon({
            key: h.key,
            emoji: h.emoji,
            kind: variant === 'red' ? 'bad' : 'good'
          });
          return (
            <SelectableCard
              key={h.key}
              label={h.label}
              isSelected={chosen.includes(h.key)}
              onChange={() => onToggle(h.key)}
              padding={2}
              variant={chosen.includes(h.key) ? variant : 'default'}
            >
              <HStack gap={1.5} align="center">
                <HabitIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <Text size="sm">{h.label}</Text>
              </HStack>
            </SelectableCard>
          );
        })}
      </HStack>
    </VStack>
  );
}

export default function Onboarding() {
  const { updateUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [goodChosen, setGoodChosen] = useState(DEFAULT_GOOD);
  const [badChosen, setBadChosen] = useState(DEFAULT_BAD);
  const [customDrafts, setCustomDrafts] = useState([]);
  const [draftName, setDraftName] = useState('');
  const [draftType, setDraftType] = useState('good');
  const [draftError, setDraftError] = useState('');
  const [bad, setBad] = useState('');
  const [good, setGood] = useState('');
  const [busy, setBusy] = useState(false);
  // Custom habits already created, so a retry after a failure does not duplicate them.
  const created = useRef(new Set());

  const options = pairOptions({ goodChosen, badChosen });
  const pairAvailable = canOfferPair(options);
  const badValue = keepOrFirst(bad, options.bad);
  const goodValue = keepOrFirst(good, options.good);

  const addDraft = () => {
    const r = addCustomDraft(customDrafts, draftName, draftType);
    if (r.error) return setDraftError(r.error);
    setCustomDrafts(r.drafts);
    setDraftName('');
    setDraftError('');
  };

  const goFromHabits = () => {
    if (!canContinueFromHabits({ goodChosen, customDrafts })) {
      return setDraftError('Pick at least one good habit to track.');
    }
    setDraftError('');
    setStep(pairAvailable ? 2 : 3);
  };

  const finish = async ({ withPair, goTo }) => {
    setBusy(true);
    try {
      const selection = selectionFromChoice(goodChosen, badChosen);
      const prefsRes = await updatePrefs({ trackedHabits: selection });

      for (const d of customDrafts) {
        if (created.current.has(d.name)) continue;
        await createCustomHabit({ name: d.name, emoji: d.emoji, type: d.type });
        created.current.add(d.name);
      }

      if (withPair && pairAvailable) {
        const b = BAD_HABITS.find((x) => x.key === badValue);
        const g = GOOD_HABITS.find((x) => x.key === goodValue);
        try {
          await createPair({
            badHabit: b.key,
            badHabitLabel: b.label,
            badHabitEmoji: b.emoji,
            isCustomBad: false,
            goodHabit: g.key,
            goodHabitLabel: g.label,
            goodHabitEmoji: g.emoji,
            isCustomGood: false,
            rules: { windowDays: 7, requireBoth: true, minLoggedDays: 1 }
          });
        } catch (err) {
          if (err?.response?.status !== 400) throw err;
        }
      }

      const res = await completeOnboarding();
      const next = res.data.user;
      if (next) {
        updateUser({
          ...next,
          preferences: { ...(next.preferences || {}), ...(prefsRes?.data?.preferences || {}) }
        });
      }
      toast.success('You are set. Log today when ready.');
      navigate(goTo, { replace: true });
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not finish setup');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4 py-10">
      <Card padding={6} width="100%" maxWidth={560}>
        <VStack gap={5}>
          <HStack gap={2} align="center">
            <Leaf className="h-5 w-5" />
            <Text weight="semibold">LifeTracker setup</Text>
          </HStack>

          <Stepper activeStep={step} label="Setup progress" density="compact">
            {STEPS.map((label) => (
              <Step key={label} label={label} />
            ))}
          </Stepper>

          {step === 0 && (
            <VStack gap={4}>
              <Heading level={1}>Track habits. Replace the ones that hold you back.</Heading>
              <Text color="secondary">
                Each day, log what you did well and where you slipped. You choose which habits to
                track, and your score counts only those.
              </Text>
              <Button label="Continue" endContent={<ArrowRight className="h-4 w-4" />} width="100%" onClick={() => setStep(1)} />
            </VStack>
          )}

          {step === 1 && (
            <VStack gap={4}>
              <Heading level={2}>Choose what you track</Heading>
              <Text color="secondary">You can change this later.</Text>
              <HabitPicker title="Good habits" items={GOOD_HABITS} chosen={goodChosen} variant="green"
                onToggle={(k) => setGoodChosen((c) => toggleKey(c, k))} />
              <HabitPicker title="Bad habits to watch" items={BAD_HABITS} chosen={badChosen} variant="red"
                onToggle={(k) => setBadChosen((c) => toggleKey(c, k))} />

              <VStack gap={2}>
                <Text type="label" color="secondary">
                  Your own habits (up to {MAX_ONBOARDING_CUSTOM})
                </Text>
                <SegmentedControl value={draftType} onChange={setDraftType} label="Habit type" size="sm">
                  <SegmentedControlItem value="good" label="Good" />
                  <SegmentedControlItem value="bad" label="Bad" />
                </SegmentedControl>
                <HStack gap={2} align="end">
                  <TextInput label="Habit name" isLabelHidden placeholder="e.g. Walk 30 minutes"
                    value={draftName} onChange={setDraftName} />
                  <Button label="Add" variant="secondary" onClick={addDraft} />
                </HStack>
                {customDrafts.length > 0 && (
                  <HStack gap={2} wrap>
                    {customDrafts.map((d) => {
                      const DraftIcon = resolveHabitIcon({ emoji: d.emoji, kind: d.type });
                      return (
                        <HStack key={d.name} gap={1} align="center">
                          <DraftIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <Text size="sm">{d.name}</Text>
                          <IconButton label={`Remove ${d.name}`} variant="ghost" size="sm"
                            icon={<X className="h-3 w-3" />}
                            onClick={() => setCustomDrafts((c) => removeCustomDraft(c, d.name))} />
                        </HStack>
                      );
                    })}
                  </HStack>
                )}
              </VStack>

              {draftError && <Banner status="error" role="alert" title={draftError} />}

              <HStack gap={2}>
                <Button label="Back" variant="ghost" onClick={() => setStep(0)} />
                <Button label="Continue" endContent={<ArrowRight className="h-4 w-4" />} onClick={goFromHabits} />
              </HStack>
            </VStack>
          )}

          {step === 2 && (
            <VStack gap={4}>
              <Heading level={2}>Pick your first replacement pair</Heading>
              <Text color="secondary">You can add more later under Replacements.</Text>
              <VStack gap={2}>
                <Text type="label" color="secondary">Bad habit</Text>
                <HStack gap={2} wrap>
                  {options.bad.map((o) => {
                    const BadIcon = resolveHabitIcon({ key: o.key, emoji: o.emoji, kind: 'bad' });
                    return (
                      <SelectableCard key={o.key} label={o.label} isSelected={badValue === o.key}
                        onChange={() => setBad(o.key)} padding={2} variant={badValue === o.key ? 'red' : 'default'}>
                        <HStack gap={1.5} align="center">
                          <BadIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <Text size="sm">{o.label}</Text>
                        </HStack>
                      </SelectableCard>
                    );
                  })}
                </HStack>
              </VStack>
              <VStack gap={2}>
                <Text type="label" color="secondary">Replace with</Text>
                <HStack gap={2} wrap>
                  {options.good.map((o) => {
                    const GoodIcon = resolveHabitIcon({ key: o.key, emoji: o.emoji, kind: 'good' });
                    return (
                      <SelectableCard key={o.key} label={o.label} isSelected={goodValue === o.key}
                        onChange={() => setGood(o.key)} padding={2} variant={goodValue === o.key ? 'green' : 'default'}>
                        <HStack gap={1.5} align="center">
                          <GoodIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <Text size="sm">{o.label}</Text>
                        </HStack>
                      </SelectableCard>
                    );
                  })}
                </HStack>
              </VStack>
              <HStack gap={2} wrap>
                <Button label="Back" variant="ghost" isDisabled={busy} onClick={() => setStep(1)} />
                <Button label="Save pair & go to log" isLoading={busy}
                  onClick={() => finish({ withPair: true, goTo: '/log' })} />
                <Button label="Skip for now" variant="secondary" isDisabled={busy} onClick={() => setStep(3)} />
              </HStack>
            </VStack>
          )}

          {step === 3 && (
            <VStack gap={4}>
              <Heading level={2}>Log once a day</Heading>
              <VStack gap={2}>
                {[
                  'Tick good habits you did and bad ones you slipped on.',
                  'Replacement pairs update when you avoid the bad and do the good.',
                  'Miss a day? Come back — no shame, just start again.'
                ].map((t) => (
                  <HStack key={t} gap={2} align="start">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" />
                    <Text color="secondary">{t}</Text>
                  </HStack>
                ))}
              </VStack>
              <Button label="Go to today’s log" isLoading={busy} width="100%"
                endContent={<ArrowRight className="h-4 w-4" />}
                onClick={() => finish({ withPair: false, goTo: '/log' })} />
              <Button label="Open dashboard instead" variant="ghost" isDisabled={busy} width="100%"
                onClick={() => finish({ withPair: false, goTo: '/dashboard' })} />
            </VStack>
          )}
        </VStack>
      </Card>
    </div>
  );
}