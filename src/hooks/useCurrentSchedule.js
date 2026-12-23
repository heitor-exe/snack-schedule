import { useMemo } from 'react';
import { useToday } from './useToday';

const parseDate = (dateStr) => new Date(dateStr + 'T00:00:00');

const findCurrentSchedule = (schedules, today) => {
  if (!schedules || schedules.length === 0) return null;
  return (
    schedules.find((s) => parseDate(s.date) >= today) ||
    schedules[schedules.length - 1]
  );
};

export function useCurrentSchedule(schedules) {
  const today = useToday();

  const currentSchedule = useMemo(
    () => findCurrentSchedule(schedules, today),
    [schedules, today]
  );

  const pastSchedules = useMemo(
    () => schedules.filter((s) => {
      const isCurrent = currentSchedule && s.date === currentSchedule.date;
      if (isCurrent) return false;
      return parseDate(s.date) < today;
    }),
    [schedules, currentSchedule, today]
  );

  const upcomingSchedules = useMemo(
    () => schedules.filter((s) => {
      const isCurrent = currentSchedule && s.date === currentSchedule.date;
      if (isCurrent) return false;
      return parseDate(s.date) >= today;
    }),
    [schedules, currentSchedule, today]
  );

  return {
    today,
    currentSchedule,
    pastSchedules,
    upcomingSchedules,
  };
}
