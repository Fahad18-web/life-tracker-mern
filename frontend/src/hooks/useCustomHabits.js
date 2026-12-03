import { useState, useEffect, useCallback } from 'react';
import {
  fetchCustomHabits,
  createCustomHabit,
  deleteCustomHabit,
  setCustomHabitSchedule
} from '../api/customHabitsAPI';
import toast from 'react-hot-toast';

export const useCustomHabits = () => {
  const [habits,  setHabits]  = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState(false);
  const [scheduleSavingId, setScheduleSavingId] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchCustomHabits();
      setHabits(res.data.habits);
    } catch {
      toast.error('Could not load custom habits.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // `schedule` is optional and only sent for good habits. Without it the habit
  // behaves exactly as before (every day).
  const addHabit = async ({ name, emoji, type, schedule }) => {
    setSaving(true);
    try {
      const payload = { name, emoji, type };
      if (schedule && type === 'good') payload.schedule = schedule;

      const res = await createCustomHabit(payload);
      // Reload so the list shows the schedule exactly as the server stored it.
      if (schedule && type === 'good') {
        await load();
      } else {
        setHabits(prev => [...prev, res.data.habit]);
      }
      toast.success(`"${name}" added!`);
      return true;
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not add habit.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const removeHabit = async (id) => {
    try {
      await deleteCustomHabit(id);
      setHabits(prev => prev.filter(h => h._id !== id));
      toast.success('Habit removed.');
    } catch {
      toast.error('Could not remove habit.');
    }
  };

  const saveSchedule = async (id, schedule) => {
    setScheduleSavingId(id);
    try {
      const res = await setCustomHabitSchedule(id, schedule);
      setHabits(prev => prev.map(h => (
        h._id === id
          ? {
              ...h,
              schedule: res.data.schedule,
              upcomingSchedule: res.data.upcomingSchedule ?? null
            }
          : h
      )));
      toast.success('Schedule saved.');
      return true;
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save schedule.');
      return false;
    } finally {
      setScheduleSavingId(null);
    }
  };

  return {
    habits, loading, saving, scheduleSavingId,
    addHabit, removeHabit, saveSchedule, reload: load
  };
};