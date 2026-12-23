import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, renderHook, act } from '@testing-library/react';
import NormalModeView from './NormalModeView';
import CurrentWeekCard from './CurrentWeekCard';
import { useSearchResults } from '../hooks/useSearchResults';

const SAMPLE_SCHEDULES = [
  {
    date: '2026-03-06',
    food_team: ['Ana'],
    drink_team: ['Bruno'],
    free_team: ['Carlos'],
  },
  {
    date: '2026-03-13',
    food_team: ['Bruno'],
    drink_team: ['Carlos'],
    free_team: ['Ana'],
  },
  {
    date: '2026-04-03',
    food_team: ['Carlos'],
    drink_team: ['Ana'],
    free_team: ['Bruno'],
  },
];

describe('NormalModeView e CalendarView', () => {
  it('abre o calendário no mês da escala atual e exibe a semana atual e passadas', () => {
    const today = new Date('2026-03-10T00:00:00');
    const currentSchedule = SAMPLE_SCHEDULES[1]; // 2026-03-13
    const pastSchedules = [SAMPLE_SCHEDULES[0]]; // 2026-03-06
    const upcomingSchedules = [SAMPLE_SCHEDULES[2]]; // 2026-04-03

    render(
      <NormalModeView
        schedules={SAMPLE_SCHEDULES}
        currentSchedule={currentSchedule}
        upcomingSchedules={upcomingSchedules}
        pastSchedules={pastSchedules}
        displayedUpcoming={upcomingSchedules}
        today={today}
        filterCriterion={{ mode: 'month', value: '' }}
        showPast={false}
        onTogglePast={vi.fn()}
        pastSectionRef={{ current: null }}
        onFilterChange={vi.fn()}
        activeQuery=""
        selectedMember=""
        isPending={false}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /calendário/i }));

    // Mês inicial deve ser Março de 2026 (mês de currentSchedule, não Abril de upcomingSchedules)
    expect(screen.getByText(/MARÇO DE 2026/i)).toBeInTheDocument();
    // Semana passada (6) e semana atual (13) devem ter dados renderizados (comidas de Ana e Bruno)
    expect(screen.getByLabelText('Comida: Ana')).toBeInTheDocument();
    expect(screen.getByLabelText('Comida: Bruno')).toBeInTheDocument();
  });

  it('move o calendário ao selecionar um mês no filtro', () => {
    const today = new Date('2026-03-10T00:00:00');
    const onFilterChange = vi.fn();

    render(
      <NormalModeView
        schedules={SAMPLE_SCHEDULES}
        currentSchedule={SAMPLE_SCHEDULES[1]}
        upcomingSchedules={[SAMPLE_SCHEDULES[2]]}
        pastSchedules={[SAMPLE_SCHEDULES[0]]}
        displayedUpcoming={[SAMPLE_SCHEDULES[2]]}
        today={today}
        filterCriterion={{ mode: 'month', value: '' }}
        showPast={false}
        onTogglePast={vi.fn()}
        pastSectionRef={{ current: null }}
        onFilterChange={onFilterChange}
        activeQuery=""
        selectedMember=""
        isPending={false}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /calendário/i }));
    expect(screen.getByText(/MARÇO DE 2026/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Selecionar mês'), {
      target: { value: '2026-04' },
    });

    expect(onFilterChange).toHaveBeenCalledWith({ mode: 'month', value: '2026-04' });
    expect(screen.getByRole('heading', { level: 3, name: /ABRIL DE 2026/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Comida: Carlos')).toBeInTheDocument();
  });

  it('mantém ViewToggle e CalendarView disponíveis mesmo sem próximas datas', () => {
    const today = new Date('2026-05-01T00:00:00');

    render(
      <NormalModeView
        schedules={SAMPLE_SCHEDULES}
        currentSchedule={SAMPLE_SCHEDULES[2]}
        upcomingSchedules={[]}
        pastSchedules={SAMPLE_SCHEDULES.slice(0, 2)}
        displayedUpcoming={[]}
        today={today}
        filterCriterion={{ mode: 'month', value: '' }}
        showPast={false}
        onTogglePast={vi.fn()}
        pastSectionRef={{ current: null }}
        onFilterChange={vi.fn()}
        activeQuery=""
        selectedMember=""
        isPending={false}
      />
    );

    const calendarBtn = screen.getByRole('button', { name: /calendário/i });
    expect(calendarBtn).toBeInTheDocument();

    fireEvent.click(calendarBtn);
    expect(screen.getByText(/ABRIL DE 2026/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Comida: Carlos')).toBeInTheDocument();
  });
});

describe('CurrentWeekCard', () => {
  it('exibe Semana Atual quando a escala é futura ou hoje', () => {
    render(
      <CurrentWeekCard
        schedule={SAMPLE_SCHEDULES[1]}
        today={new Date('2026-03-10T00:00:00')}
      />
    );

    expect(screen.getByText('Semana Atual')).toBeInTheDocument();
    expect(screen.getByText(/desta sexta/i)).toBeInTheDocument();
  });

  it('exibe Última escala e texto de temporada encerrada quando a data já passou', () => {
    render(
      <CurrentWeekCard
        schedule={SAMPLE_SCHEDULES[2]}
        today={new Date('2026-05-01T00:00:00')}
      />
    );

    expect(screen.getByText('Última escala')).toBeInTheDocument();
    expect(screen.getByText(/temporada foi encerrada/i)).toBeInTheDocument();
  });
});

describe('useSearchResults filtro derivado', () => {
  it('atualiza a lista filtrada após regeneração e limpa critério inexistente', () => {
    const today = new Date('2026-03-01T00:00:00');
    const initial = [
      { date: '2026-03-06', food_team: ['Antigo'], drink_team: ['B'], free_team: ['C'] },
      { date: '2026-04-03', food_team: ['AbrilAntigo'], drink_team: ['B'], free_team: ['C'] },
    ];

    const { result, rerender } = renderHook(
      ({ schedules, current }) => useSearchResults(schedules, current, today),
      { initialProps: { schedules: initial, current: initial[0] } }
    );

    act(() => {
      result.current.handleFilterChange({ mode: 'month', value: '2026-04' });
    });

    expect(result.current.displayedUpcoming).toHaveLength(1);
    expect(result.current.displayedUpcoming[0].food_team).toEqual(['AbrilAntigo']);

    // Regenera com novos membros mantendo abril -> deve refletir novos dados imediatamente
    const regeneratedSameMonth = [
      { date: '2026-03-06', food_team: ['Novo1'], drink_team: ['B'], free_team: ['C'] },
      { date: '2026-04-03', food_team: ['AbrilNovo'], drink_team: ['B'], free_team: ['C'] },
    ];
    rerender({ schedules: regeneratedSameMonth, current: regeneratedSameMonth[0] });

    expect(result.current.displayedUpcoming).toHaveLength(1);
    expect(result.current.displayedUpcoming[0].food_team).toEqual(['AbrilNovo']);
    expect(result.current.filterCriterion).toEqual({ mode: 'month', value: '2026-04' });

    // Regenera mudando período para maio (abril não existe mais) -> critério sincroniza para vazio
    const regeneratedOtherMonth = [
      { date: '2026-05-01', food_team: ['Maio1'], drink_team: ['B'], free_team: ['C'] },
      { date: '2026-05-08', food_team: ['Maio2'], drink_team: ['B'], free_team: ['C'] },
    ];
    rerender({ schedules: regeneratedOtherMonth, current: regeneratedOtherMonth[0] });

    expect(result.current.filterCriterion).toEqual({ mode: 'month', value: '' });
    expect(result.current.displayedUpcoming).toHaveLength(1);
    expect(result.current.displayedUpcoming[0].date).toBe('2026-05-08');
  });
});
