import { useState, useEffect } from 'react';

export function getToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getMsUntilNextMidnight() {
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(1000, nextMidnight.getTime() - now.getTime() + 100);
}

export function useToday() {
  const [today, setToday] = useState(getToday);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    let timeoutId;

    const syncToday = () => {
      const current = getToday();
      setToday((prev) => (isSameDay(prev, current) ? prev : current));
    };

    const scheduleMidnightCheck = () => {
      timeoutId = window.setTimeout(() => {
        syncToday();
        scheduleMidnightCheck();
      }, getMsUntilNextMidnight());
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncToday();
      }
    };

    const handleFocus = () => {
      syncToday();
    };

    scheduleMidnightCheck();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  return today;
}
