import { describe, it, expect, vi } from 'vitest';
import { generateBalancedSchedule } from './scheduler';
import { getDozenFridays } from './dateUtils';
import { MEMBERS } from './constants';

function createSeededRandom(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('generateBalancedSchedule', () => {
  const seasonFridays = getDozenFridays('2026-02-27', '2026-07-03');

  it('respeita a divisão 6 comida / 4 bebida / resto folga para 10+ membros sem repetição', () => {
    const schedule = generateBalancedSchedule(seasonFridays, MEMBERS, createSeededRandom(1));

    expect(schedule).toHaveLength(seasonFridays.length);

    for (const day of schedule) {
      expect(day.food_team).toHaveLength(6);
      expect(day.drink_team).toHaveLength(4);
      expect(day.free_team).toHaveLength(MEMBERS.length - 10);

      const allAssigned = [...day.food_team, ...day.drink_team, ...day.free_team];
      expect(allAssigned).toHaveLength(MEMBERS.length);
      expect(new Set(allAssigned).size).toBe(MEMBERS.length);
    }
  });

  it('funciona corretamente com 10 membros (0 folga) e menos de 10 membros sem repetição', () => {
    const tenMembers = MEMBERS.slice(0, 10);
    const schedule10 = generateBalancedSchedule(seasonFridays.slice(0, 4), tenMembers, () => 0.1);
    for (const day of schedule10) {
      expect(day.food_team).toHaveLength(6);
      expect(day.drink_team).toHaveLength(4);
      expect(day.free_team).toHaveLength(0);
    }

    const fiveMembers = ['Ana', 'Bruno', 'Carlos', 'Diana', 'Eduardo'];
    const schedule5 = generateBalancedSchedule(seasonFridays.slice(0, 4), fiveMembers, () => 0.2);
    for (const day of schedule5) {
      const all = [...day.food_team, ...day.drink_team, ...day.free_team];
      expect(all).toHaveLength(fiveMembers.length);
      expect(new Set(all).size).toBe(fiveMembers.length);
    }
  });

  it('mantém equilíbrio justo entre comida, bebida e folga ao longo da temporada', () => {
    const schedule = generateBalancedSchedule(seasonFridays, MEMBERS, createSeededRandom(7));

    const counts = Object.fromEntries(
      MEMBERS.map((m) => [m, { food: 0, drink: 0, free: 0 }])
    );

    for (const day of schedule) {
      day.food_team.forEach((m) => { counts[m].food += 1; });
      day.drink_team.forEach((m) => { counts[m].drink += 1; });
      day.free_team.forEach((m) => { counts[m].free += 1; });
    }

    const freeCounts = MEMBERS.map((m) => counts[m].free);
    const drinkCounts = MEMBERS.map((m) => counts[m].drink);
    const foodCounts = MEMBERS.map((m) => counts[m].food);

    expect(Math.max(...freeCounts) - Math.min(...freeCounts)).toBeLessThanOrEqual(2);
    expect(Math.max(...drinkCounts) - Math.min(...drinkCounts)).toBeLessThanOrEqual(2);
    expect(Math.max(...foodCounts) - Math.min(...foodCounts)).toBeLessThanOrEqual(2);
  });

  it('é determinístico quando recebe um gerador random fixo', () => {
    const first = generateBalancedSchedule(seasonFridays, MEMBERS, createSeededRandom(12345));
    const second = generateBalancedSchedule(seasonFridays, MEMBERS, createSeededRandom(12345));

    expect(first).toEqual(second);
  });

  it('não chama console.table durante a geração', () => {
    const tableSpy = vi.spyOn(console, 'table').mockImplementation(() => {});
    try {
      generateBalancedSchedule(seasonFridays.slice(0, 3), MEMBERS, () => 0);
      expect(tableSpy).not.toHaveBeenCalled();
    } finally {
      tableSpy.mockRestore();
    }
  });

  it('retorna lista vazia quando não há datas ou membros', () => {
    expect(generateBalancedSchedule([], MEMBERS, () => 0)).toEqual([]);
    expect(generateBalancedSchedule(seasonFridays.slice(0, 2), [], () => 0)).toEqual([]);
  });
});
