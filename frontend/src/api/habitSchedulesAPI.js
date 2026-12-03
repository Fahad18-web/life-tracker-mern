import api from './axiosInstance';

// Schedules of the built-in good habits (morning, exercise, ...).
export const fetchHabitSchedules = () => api.get('/habit-schedules');
export const saveHabitSchedule = (key, schedule) =>
  api.put(`/habit-schedules/${encodeURIComponent(key)}`, { schedule });