import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { fetchHabitSchedules, saveHabitSchedule } from '../api/habitSchedulesAPI';

// Schedules of the built-in good habits, keyed by habit key:
// { exercise: { schedule, upcomingSchedule }, ... }
export const useHabitSchedules = () => {
  const [schedules, setSchedules] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchHabitSchedules();
      setSchedules(res.data.schedules || {});
    } catch {
      toast.error('Could not load habit schedules.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const saveSchedule = async (key, schedule) => {
    setSavingKey(key);
    try {
      const res = await saveHabitSchedule(key, schedule);
      setSchedules((prev) => ({
        ...prev,
        [key]: {
          schedule: res.data.schedule,
          upcomingSchedule: res.data.upcomingSchedule ?? null
        }
      }));
      toast.success('Schedule saved.');
      return true;
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save schedule.');
      return false;
    } finally {
      setSavingKey(null);
    }
  };

  return { schedules, loading, savingKey, saveSchedule, reload: load };
};