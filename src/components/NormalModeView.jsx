import React, { useState, useMemo, useCallback, memo } from 'react';
import CurrentWeekCard from './CurrentWeekCard';
import ScheduleFilter from './ScheduleFilter';
import ScheduleList from './ScheduleList';
import PastToggle from './PastToggle';
import ViewToggle from './ViewToggle';
import CalendarView from './CalendarView';

function getInitialCalendarMonth(currentSchedule, schedules, today) {
  if (currentSchedule?.date) {
    const d = new Date(currentSchedule.date + 'T00:00:00');
    return new Date(d.getFullYear(), d.getMonth(), 1);
  }
  if (schedules.length > 0) {
    const d = new Date(schedules[0].date + 'T00:00:00');
    return new Date(d.getFullYear(), d.getMonth(), 1);
  }
  const base = today ?? new Date();
  return new Date(base.getFullYear(), base.getMonth(), 1);
}

export default memo(function NormalModeView({
  schedules = [],
  currentSchedule,
  upcomingSchedules,
  pastSchedules,
  displayedUpcoming,
  today,
  filterCriterion,
  showPast,
  onTogglePast,
  pastSectionRef,
  onFilterChange,
  activeQuery,
  selectedMember,
  isPending,
}) {
  const [viewMode, setViewMode] = useState('list');
  const anchorDate = currentSchedule?.date ?? null;

  const defaultMonth = useMemo(
    () => getInitialCalendarMonth(currentSchedule, schedules, today),
    [currentSchedule, schedules, today],
  );

  const [calendarSelection, setCalendarSelection] = useState({
    anchorDate,
    month: null,
  });

  const calendarMonth =
    calendarSelection.month && calendarSelection.anchorDate === anchorDate
      ? calendarSelection.month
      : defaultMonth;

  const handlePrevMonth = useCallback(() => {
    setCalendarSelection((prev) => {
      const base = prev.month && prev.anchorDate === anchorDate ? prev.month : defaultMonth;
      return {
        anchorDate,
        month: new Date(base.getFullYear(), base.getMonth() - 1, 1),
      };
    });
  }, [anchorDate, defaultMonth]);

  const handleNextMonth = useCallback(() => {
    setCalendarSelection((prev) => {
      const base = prev.month && prev.anchorDate === anchorDate ? prev.month : defaultMonth;
      return {
        anchorDate,
        month: new Date(base.getFullYear(), base.getMonth() + 1, 1),
      };
    });
  }, [anchorDate, defaultMonth]);

  const handleFilterChangeWithCalendar = useCallback(
    (nextFilter) => {
      onFilterChange(nextFilter);
      if (nextFilter?.mode === 'month' && nextFilter.value) {
        const [y, m] = nextFilter.value.split('-').map(Number);
        setCalendarSelection({
          anchorDate,
          month: new Date(y, m - 1, 1),
        });
      }
    },
    [onFilterChange, anchorDate],
  );

  return (
    <>
      {currentSchedule && (
        <CurrentWeekCard
          schedule={currentSchedule}
          activeQuery={activeQuery}
          selectedMember={selectedMember}
          today={today}
        />
      )}

      {upcomingSchedules.length > 0 && (
        <ScheduleFilter
          schedules={upcomingSchedules}
          filterCriterion={filterCriterion}
          onFilterChange={handleFilterChangeWithCalendar}
        />
      )}

      {schedules.length > 0 && (
        <ViewToggle viewMode={viewMode} onViewChange={setViewMode} />
      )}

      {viewMode === 'calendar' && schedules.length > 0 && (
        <section className="mt-4">
          <CalendarView
            schedules={schedules}
            month={calendarMonth}
            today={today}
            selectedMember={selectedMember}
            activeQuery={activeQuery}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            loading={isPending}
          />
        </section>
      )}

      {viewMode === 'list' && displayedUpcoming.length > 0 && (
        <section className="mt-4">
          <h2 className="text-2xl font-black flex items-center gap-3 text-text-main uppercase tracking-tighter mb-6">
            <span className="material-symbols-outlined text-primary">calendar_month</span>
            Próximas Escalas
          </h2>
          <ScheduleList
            schedules={displayedUpcoming}
            isPast={false}
            activeQuery={activeQuery}
            selectedMember={selectedMember}
          />
        </section>
      )}

      {pastSchedules.length > 0 && (
        <>
          <PastToggle
            isOpen={showPast}
            onToggle={onTogglePast}
            count={pastSchedules.length}
          />

          {showPast && (
            <section ref={pastSectionRef} className="mt-16 pt-8 border-t border-border-muted">
              <h2 className="text-2xl font-black flex items-center gap-3 text-text-muted uppercase tracking-tighter mb-6">
                <span className="material-symbols-outlined">history</span>
                Escalas Anteriores
              </h2>
              <ScheduleList
                schedules={pastSchedules}
                isPast={true}
                activeQuery={activeQuery}
                selectedMember={selectedMember}
              />
            </section>
          )}
        </>
      )}
    </>
  );
});
