import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useSchedules } from './useSchedules';

const mockState = vi.hoisted(() => ({ client: null }));

vi.mock('../services/supabaseClient', () => ({
  get supabase() {
    return mockState.client;
  },
}));

const BASE_CONFIG = {
  startDate: '2026-03-06',
  endDate: '2026-03-20',
  members: [
    'Ana', 'Bruno', 'Carlos', 'Diana', 'Eduardo',
    'Fernanda', 'Gabriel', 'Helena', 'Igor', 'Julia',
    'Lucas', 'Mariana',
  ],
};

const EXISTING_ROWS = [
  {
    id: 'row-1',
    date: '2026-03-06',
    food_team: ['Ana', 'Bruno', 'Carlos', 'Diana', 'Eduardo', 'Fernanda'],
    drink_team: ['Gabriel', 'Helena', 'Igor', 'Julia'],
    free_team: ['Lucas', 'Mariana'],
    created_at: '2026-03-01T00:00:00Z',
  },
];

function createSupabaseMock({
  selectImpl,
  deleteImpl,
  insertImpl,
} = {}) {
  const order = vi.fn(selectImpl ?? (async () => ({ data: EXISTING_ROWS, error: null })));
  const select = vi.fn(() => ({ order }));
  const neq = vi.fn(deleteImpl ?? (async () => ({ error: null })));
  const del = vi.fn(() => ({ neq }));
  const insert = vi.fn(insertImpl ?? (async () => ({ error: null })));
  const from = vi.fn(() => ({
    select,
    delete: del,
    insert,
  }));

  return {
    client: { from },
    spies: { from, select, order, del, neq, insert },
  };
}

describe('useSchedules', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    mockState.client = null;
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('gera escala em memória quando o Supabase não está configurado', async () => {
    mockState.client = null;

    const { result } = renderHook(() => useSchedules(BASE_CONFIG));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBeNull();
    expect(result.current.schedules).toHaveLength(3);
  });

  it('expõe erro sem gerar escala falsa quando a leitura falha e permite tentar novamente', async () => {
    let attempts = 0;
    const { client } = createSupabaseMock({
      selectImpl: async () => {
        attempts += 1;
        if (attempts === 1) {
          return { data: null, error: { message: 'Falha de conexão' } };
        }
        return { data: EXISTING_ROWS, error: null };
      },
    });
    mockState.client = client;

    const { result } = renderHook(() => useSchedules(BASE_CONFIG));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBe('Falha de conexão');
    expect(result.current.schedules).toEqual([]);

    act(() => {
      result.current.retry();
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.schedules).toEqual(EXISTING_ROWS);
    });

    expect(result.current.error).toBeNull();
  });

  it('trata exceção de rede no carregamento e sempre finaliza loading', async () => {
    const { client } = createSupabaseMock({
      selectImpl: async () => {
        throw new Error('Network offline');
      },
    });
    mockState.client = client;

    const { result } = renderHook(() => useSchedules(BASE_CONFIG));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBe('Network offline');
    expect(result.current.schedules).toEqual([]);
  });

  it('mantém estado vazio sem inserir no banco quando a tabela está vazia', async () => {
    const { client, spies } = createSupabaseMock({
      selectImpl: async () => ({ data: [], error: null }),
    });
    mockState.client = client;

    const { result } = renderHook(() => useSchedules(BASE_CONFIG));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBeNull();
    expect(result.current.schedules).toEqual([]);
    expect(spies.insert).not.toHaveBeenCalled();
  });

  it('não recarrega do banco só porque seasonConfig mudou após montar', async () => {
    const { client, spies } = createSupabaseMock();
    mockState.client = client;

    const { result, rerender } = renderHook(({ cfg }) => useSchedules(cfg), {
      initialProps: { cfg: BASE_CONFIG },
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(spies.select).toHaveBeenCalledTimes(1);

    rerender({
      cfg: { ...BASE_CONFIG, endDate: '2026-04-03' },
    });

    expect(spies.select).toHaveBeenCalledTimes(1);
  });

  describe('regenerateSchedules', () => {
    it('rejeita período sem sexta-feira antes de tocar no banco', async () => {
      const { client, spies } = createSupabaseMock();
      mockState.client = client;

      const { result } = renderHook(() => useSchedules(BASE_CONFIG));
      await waitFor(() => expect(result.current.loading).toBe(false));

      spies.from.mockClear();

      await expect(
        result.current.regenerateSchedules({
          ...BASE_CONFIG,
          startDate: '2026-03-02',
          endDate: '2026-03-05',
        })
      ).rejects.toThrow(/nenhuma sexta-feira/i);

      expect(spies.from).not.toHaveBeenCalled();
    });

    it('lê linhas atuais, apaga, insere nova escala e atualiza o estado em caso de sucesso', async () => {
      const { client, spies } = createSupabaseMock();
      mockState.client = client;

      const { result } = renderHook(() => useSchedules(BASE_CONFIG));
      await waitFor(() => expect(result.current.loading).toBe(false));

      let generated;
      await act(async () => {
        generated = await result.current.regenerateSchedules(BASE_CONFIG);
      });

      expect(generated).toHaveLength(3);
      expect(spies.select).toHaveBeenCalledTimes(2); // 1 carregamento inicial + 1 backup
      expect(spies.del).toHaveBeenCalledTimes(1);
      expect(spies.insert).toHaveBeenCalledTimes(1);
      expect(spies.insert).toHaveBeenCalledWith(generated);
      expect(result.current.schedules).toEqual(generated);
    });

    it('não apaga o banco quando a leitura de backup falha', async () => {
      let selectCalls = 0;
      const { client, spies } = createSupabaseMock({
        selectImpl: async () => {
          selectCalls += 1;
          if (selectCalls === 1) return { data: EXISTING_ROWS, error: null };
          return { data: null, error: { message: 'Permissão negada na leitura', code: '42501' } };
        },
      });
      mockState.client = client;

      const { result } = renderHook(() => useSchedules(BASE_CONFIG));
      await waitFor(() => expect(result.current.loading).toBe(false));

      await expect(
        result.current.regenerateSchedules(BASE_CONFIG)
      ).rejects.toThrow(/SELECT/i);

      expect(spies.del).not.toHaveBeenCalled();
      expect(spies.insert).not.toHaveBeenCalled();
    });

    it('restaura as linhas antigas e informa no erro quando a inserção da nova escala falha', async () => {
      let insertCalls = 0;
      const { client, spies } = createSupabaseMock({
        insertImpl: async () => {
          insertCalls += 1;
          if (insertCalls === 1) {
            return { error: { message: 'Falha ao inserir' } };
          }
          return { error: null };
        },
      });
      mockState.client = client;

      const { result } = renderHook(() => useSchedules(BASE_CONFIG));
      await waitFor(() => expect(result.current.loading).toBe(false));

      await expect(
        result.current.regenerateSchedules(BASE_CONFIG)
      ).rejects.toThrow(/escala anterior foi restaurada/i);

      expect(spies.del).toHaveBeenCalledTimes(1);
      expect(spies.insert).toHaveBeenCalledTimes(2);
      expect(spies.insert.mock.calls[1][0]).toEqual([
        {
          date: EXISTING_ROWS[0].date,
          food_team: EXISTING_ROWS[0].food_team,
          drink_team: EXISTING_ROWS[0].drink_team,
          free_team: EXISTING_ROWS[0].free_team,
        },
      ]);
    });

    it('informa no erro quando tanto a inserção quanto a restauração falham', async () => {
      let insertCalls = 0;
      const { client, spies } = createSupabaseMock({
        insertImpl: async () => {
          insertCalls += 1;
          if (insertCalls === 1) {
            return { error: { message: 'Erro na inserção nova' } };
          }
          return { error: { message: 'Erro na restauração' } };
        },
      });
      mockState.client = client;

      const { result } = renderHook(() => useSchedules(BASE_CONFIG));
      await waitFor(() => expect(result.current.loading).toBe(false));

      await expect(
        result.current.regenerateSchedules(BASE_CONFIG)
      ).rejects.toThrow(/tentativa de restaurar a escala anterior também falhou/i);

      expect(spies.insert).toHaveBeenCalledTimes(2);
    });
  });
});
