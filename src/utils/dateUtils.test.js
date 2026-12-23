import { describe, it, expect } from 'vitest';
import { getDozenFridays, formatDatePT } from './dateUtils';

function toIsoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

describe('dateUtils', () => {
  it('retorna todas as sextas-feiras no intervalo inclusivo sem deslocamento de fuso', () => {
    // 2026-03-06, 2026-03-13, 2026-03-20, 2026-03-27 são sextas-feiras
    const fridays = getDozenFridays('2026-03-06', '2026-03-27');

    expect(fridays.map(toIsoDate)).toEqual([
      '2026-03-06',
      '2026-03-13',
      '2026-03-20',
      '2026-03-27',
    ]);
    fridays.forEach((d) => {
      expect(d.getDay()).toBe(5);
    });
  });

  it('começa na próxima sexta quando a data inicial é sábado ou meio da semana', () => {
    // 2026-03-07 é sábado -> próxima sexta é 2026-03-13
    const fromSaturday = getDozenFridays('2026-03-07', '2026-03-20');
    expect(fromSaturday.map(toIsoDate)).toEqual(['2026-03-13', '2026-03-20']);

    // 2026-03-02 é segunda -> primeira sexta é 2026-03-06
    const fromMonday = getDozenFridays('2026-03-02', '2026-03-10');
    expect(fromMonday.map(toIsoDate)).toEqual(['2026-03-06']);
  });

  it('retorna lista vazia quando o período não contém nenhuma sexta-feira', () => {
    // 2026-03-02 (seg) até 2026-03-05 (qui)
    expect(getDozenFridays('2026-03-02', '2026-03-05')).toEqual([]);
  });

  it('formata data em português com dia e mês por extenso', () => {
    const formatted = formatDatePT(new Date('2026-02-20T00:00:00'));
    expect(formatted.toLowerCase()).toBe('20 de fevereiro');
  });
});
