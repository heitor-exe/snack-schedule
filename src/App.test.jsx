import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from './App';

const mockState = vi.hoisted(() => ({ client: null }));

vi.mock('./services/supabaseClient', () => ({
  get supabase() {
    return mockState.client;
  },
}));

vi.mock('./services/pwaUpdate', () => ({
  subscribeToPwaUpdate: vi.fn(() => () => {}),
  applyPwaUpdate: vi.fn(),
  dismissPwaUpdate: vi.fn(),
}));

function createMockSupabase(selectImpl) {
  const order = vi.fn(selectImpl);
  const select = vi.fn(() => ({ order }));
  const insert = vi.fn(async () => ({ error: null }));
  return {
    client: {
      from: vi.fn(() => ({ select, insert })),
    },
    insert,
  };
}

describe('App estados de erro e vazio', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    window.localStorage.clear();
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('mostra mensagem de erro, botão Tentar novamente e mantém Admin acessível', async () => {
    let calls = 0;
    const { client } = createMockSupabase(async () => {
      calls += 1;
      if (calls === 1) {
        return { data: null, error: { message: 'Servidor indisponível' } };
      }
      return {
        data: [
          {
            date: '2026-04-03',
            food_team: ['Ana'],
            drink_team: ['Bruno'],
            free_team: ['Carlos'],
          },
        ],
        error: null,
      };
    });
    mockState.client = client;

    render(<App deferredInstallPrompt={null} />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    expect(screen.getByText('Servidor indisponível')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /tentar novamente/i })).toBeInTheDocument();

    // Admin acessível no estado de erro
    fireEvent.click(screen.getByRole('button', { name: 'Admin' }));
    expect(screen.getByRole('dialog', { name: /configuração administrativa/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    // Tentar novamente recarrega com sucesso
    fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  it('mostra estado vazio orientando o admin sem gravar quando a tabela está vazia', async () => {
    const { client, insert } = createMockSupabase(async () => ({ data: [], error: null }));
    mockState.client = client;

    render(<App deferredInstallPrompt={null} />);

    await waitFor(() => {
      expect(screen.getByText(/nenhuma escala cadastrada/i)).toBeInTheDocument();
    });

    expect(insert).not.toHaveBeenCalled();

    // Admin acessível no estado vazio
    fireEvent.click(screen.getByRole('button', { name: /abrir admin/i }));
    expect(screen.getByRole('dialog', { name: /configuração administrativa/i })).toBeInTheDocument();
  });
});
