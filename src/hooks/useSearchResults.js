import { useMemo, useState, useCallback, useTransition } from 'react';
import { useToday } from './useToday';
import { filterByName } from '../utils/filterUtils';

const parseDate = (dateStr) => new Date(dateStr + 'T00:00:00');

const getMonthKey = (dateStr) => {
  const d = parseDate(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const DEFAULT_FILTER = { mode: 'month', value: '' };

export function useSearchResults(schedules, currentSchedule = null, todayProp = null) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCriterion, setFilterCriterion] = useState(DEFAULT_FILTER);
  const [isPending, startTransition] = useTransition();
  const hookToday = useToday();
  const today = todayProp ?? hookToday;

  const isSearchActive = searchQuery.trim().length > 0;

  const searchResults = useMemo(
    () => (isSearchActive ? (filterByName(schedules, searchQuery) ?? []) : null),
    [schedules, searchQuery, isSearchActive]
  );

  const searchUpcoming = useMemo(
    () => {
      if (!searchResults) return [];
      return searchResults.filter((s) => {
        const matchesDate = parseDate(s.date) >= today;
        const isCurrent = currentSchedule && s.date === currentSchedule.date;
        return matchesDate && !isCurrent;
      });
    },
    [searchResults, today, currentSchedule]
  );

  const searchPast = useMemo(
    () => (searchResults ? searchResults.filter((s) => parseDate(s.date) < today) : []),
    [searchResults, today]
  );

  const baseUpcoming = useMemo(
    () =>
      schedules.filter((s) => {
        const matchesDate = parseDate(s.date) >= today;
        const isCurrent = currentSchedule && s.date === currentSchedule.date;
        return matchesDate && !isCurrent;
      }),
    [schedules, today, currentSchedule]
  );

  const effectiveFilter = useMemo(() => {
    if (!filterCriterion.value) {
      return filterCriterion;
    }

    const exists =
      filterCriterion.mode === 'week'
        ? baseUpcoming.some((s) => s.date === filterCriterion.value)
        : baseUpcoming.some((s) => getMonthKey(s.date) === filterCriterion.value);

    return exists ? filterCriterion : { mode: filterCriterion.mode, value: '' };
  }, [filterCriterion, baseUpcoming]);

  const displayedUpcoming = useMemo(() => {
    if (!effectiveFilter.value) {
      return baseUpcoming;
    }

    if (effectiveFilter.mode === 'week') {
      return baseUpcoming.filter((s) => s.date === effectiveFilter.value);
    }

    return baseUpcoming.filter((s) => getMonthKey(s.date) === effectiveFilter.value);
  }, [baseUpcoming, effectiveFilter]);

  const handleSearchChange = useCallback((val) => {
    setSearchQuery(val);
    if (val) {
      setFilterCriterion((prev) => (prev.value ? { ...prev, value: '' } : prev));
    }
  }, []);

  const handleFilterChange = useCallback(
    (nextFilter) => {
      startTransition(() => {
        if (!nextFilter) {
          setFilterCriterion((prev) => ({ ...prev, value: '' }));
          return;
        }
        setFilterCriterion({
          mode: nextFilter.mode === 'week' ? 'week' : 'month',
          value: nextFilter.value ?? '',
        });
      });
    },
    [startTransition]
  );

  return {
    searchQuery,
    setSearchQuery,
    isSearchActive,
    searchResults,
    searchUpcoming,
    searchPast,
    displayedUpcoming,
    filterCriterion: effectiveFilter,
    isPending,
    handleSearchChange,
    handleFilterChange,
  };
}
