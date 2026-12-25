import { useState } from 'react';
import toast from 'react-hot-toast';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { Banner } from '@astryxdesign/core/Banner';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { SelectableCard } from '@astryxdesign/core/SelectableCard';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { updatePrefs } from '../api/authAPI';
import { useAuth } from '../contexts/AuthContext';
import { GOOD_HABITS, BAD_HABITS } from '../utils/habitCatalog';
import { resolveHabitIcon } from '../utils/habitIcons';
import {
  resolveTracked,
  toggleKey,
  selectionFromChoice,
  selectionChanged,
  userWithSelection
} from '../utils/trackedHabits';

function Group({ title, items, chosen, onToggle, variant }) {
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

/**
 * Choose which built-in habits appear on the daily log and count towards the
 * score. `customGoodCount` is how many good custom habits exist, because at
 * least one good habit overall is needed to have a score.
 */
export default function TrackedHabitsCard({ customGoodCount = 0 }) {
  const { user, updateUser } = useAuth();
  const stored = user?.preferences?.trackedHabits;
  const initial = resolveTracked(stored);

  const [good, setGood] = useState(initial.good);
  const [bad, setBad] = useState(initial.bad);
  const [saving, setSaving] = useState(false);

  const changed = selectionChanged(stored, good, bad);
  const noGood = good.length + customGoodCount === 0;

  const save = async () => {
    setSaving(true);
    try {
      const selection = selectionFromChoice(good, bad);
      const res = await updatePrefs({ trackedHabits: selection });
      if (user) updateUser(userWithSelection(user, selection, res?.data?.preferences));
      toast.success('Tracked habits updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save your habits');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card padding={5}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={2}>Habits you track</Heading>
          <Text color="secondary" size="sm">
            Only these appear on your daily log and count towards your score. Past days keep
            what you tracked back then, and a habit you turn off is never counted as missed.
          </Text>
        </VStack>

        <Group title="Good habits" items={GOOD_HABITS} chosen={good} variant="green"
          onToggle={(k) => setGood((c) => toggleKey(c, k))} />
        <Group title="Bad habits to watch" items={BAD_HABITS} chosen={bad} variant="red"
          onToggle={(k) => setBad((c) => toggleKey(c, k))} />

        {noGood && (
          <Banner status="warning" title="Keep at least one good habit, built-in or your own." />
        )}

        <HStack gap={2}>
          <Button label="Save" isLoading={saving} isDisabled={!changed || noGood} onClick={save} />
          <Button label="Reset" variant="ghost" isDisabled={!changed || saving}
            onClick={() => { setGood(initial.good); setBad(initial.bad); }} />
        </HStack>
      </VStack>
    </Card>
  );
}