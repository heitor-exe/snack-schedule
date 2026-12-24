import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabaseClient';
import { getDozenFridays } from '../utils/dateUtils';
import { generateBalancedSchedule } from '../utils/scheduler';

const DELETE_ALL_SENTINEL_ID = '00000000-0000-0000-0000-000000000000';

const OPERATION_LABELS = {
  read: 'ler a escala atual antes da substituição',
  delete: 'remover a escala atual',
  insert: 'salvar a nova escala',
};

function buildSchedulePersistenceError(operation, error) {
  const friendlyOperation = OPERATION_LABELS[operation] ?? 'atualizar a escala';

  if (!error) {
    return new Error(`Não foi possível ${friendlyOperation}.`);
  }

  if (error.code === '42501') {
    const sqlOp = operation === 'read' ? 'SELECT' : operation.toUpperCase();
    return new Error(
      `Sem permissão para ${friendlyOperation}. Verifique a policy de ${sqlOp} no Supabase.`
    );
  }

  if (error.code === '23505') {
    return new Error(
      'Já existe uma escala salva para uma ou mais datas. A escala antiga provavelmente não foi removida antes da nova gravação.'
    );
  }

  if (error.message) {
    return new Error(`Não foi possível ${friendlyOperation}: ${error.message}`);
  }

  return new Error(`Não foi possível ${friendlyOperation}.`);
}

function toInsertRows(rows) {
  return (rows ?? []).map(({ date, food_team, drink_team, free_team }) => ({
    date,
    food_team,
    drink_team,
    free_team,
  }));
}

async function loadSchedules(seasonConfig, isCancelled, setSchedules, setLoading, setError) {
  setLoading(true);
  setError(null);

  try {
    if (!supabase) {
      const fridays = getDozenFridays(seasonConfig.startDate, seasonConfig.endDate);
      const generated = generateBalancedSchedule(fridays, seasonConfig.members);
      if (isCancelled()) return;
      setSchedules(generated);
      return;
    }

    const response = await supabase
      .from('schedules')
      .select('*')
      .order('date', { ascending: true });

    if (isCancelled()) return;

    if (response?.error) {
      console.error('Erro ao carregar escalas do Supabase:', response.error);
      setSchedules([]);
      setError(
        response.error.message ||
          'Não foi possível carregar as escalas. Verifique sua conexão e tente novamente.'
      );
      return;
    }

    const rows = Array.isArray(response?.data) ? response.data : [];
    setSchedules(rows);
  } catch (err) {
    if (isCancelled()) return;
    console.error('Erro ao carregar escalas do Supabase:', err);
    setSchedules([]);
    setError(
      err?.message ||
        'Não foi possível carregar as escalas. Verifique sua conexão e tente novamente.'
    );
  } finally {
    if (!isCancelled()) {
      setLoading(false);
    }
  }
}

export function useSchedules(seasonConfig) {
  const [initialConfig] = useState(seasonConfig);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  const retry = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const isCancelled = () => cancelled;

    loadSchedules(initialConfig, isCancelled, setSchedules, setLoading, setError);

    return () => {
      cancelled = true;
    };
  }, [initialConfig, reloadCount]);

  const regenerateSchedules = useCallback(async (newConfig) => {
    const fridays = getDozenFridays(newConfig.startDate, newConfig.endDate);
    if (fridays.length === 0) {
      throw new Error(
        'Nenhuma sexta-feira encontrada no período informado. Ajuste as datas e tente novamente.'
      );
    }

    const generated = generateBalancedSchedule(fridays, newConfig.members);
    if (generated.length === 0) {
      throw new Error(
        'Não foi possível gerar a nova escala. Confira as datas e a lista de membros.'
      );
    }

    if (supabase) {
      let previousRows = [];
      let readError = null;
      try {
        const response = await supabase
          .from('schedules')
          .select('*')
          .order('date', { ascending: true });
        readError = response?.error ?? null;
        if (!readError) {
          previousRows = toInsertRows(response?.data);
        }
      } catch (err) {
        readError = err;
      }

      if (readError) {
        throw buildSchedulePersistenceError('read', readError);
      }

      let deleteError = null;
      try {
        const response = await supabase
          .from('schedules')
          .delete()
          .neq('id', DELETE_ALL_SENTINEL_ID);
        deleteError = response?.error ?? null;
      } catch (err) {
        deleteError = err;
      }

      if (deleteError) {
        throw buildSchedulePersistenceError('delete', deleteError);
      }

      let insertError = null;
      try {
        const response = await supabase.from('schedules').insert(generated);
        insertError = response?.error ?? null;
      } catch (err) {
        insertError = err;
      }

      if (insertError) {
        const baseError = buildSchedulePersistenceError('insert', insertError);
        if (previousRows.length > 0) {
          let restoreError = null;
          try {
            const restoreResponse = await supabase.from('schedules').insert(previousRows);
            restoreError = restoreResponse?.error ?? null;
          } catch (err) {
            restoreError = err;
          }

          if (restoreError) {
            throw new Error(
              `${baseError.message} A tentativa de restaurar a escala anterior também falhou (${restoreError.message || 'erro desconhecido'}).`
            );
          }

          throw new Error(
            `${baseError.message} A escala anterior foi restaurada com segurança.`
          );
        }

        throw baseError;
      }
    }

    setError(null);
    setSchedules(generated);
    return generated;
  }, []);

  return { schedules, loading, error, retry, regenerateSchedules };
}
