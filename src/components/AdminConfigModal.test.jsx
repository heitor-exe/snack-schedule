import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AdminConfigModal from './AdminConfigModal';

const DEFAULT_CONFIG = {
  startDate: '2026-03-06',
  endDate: '2026-03-27',
  members: ['Ana', 'Bruno', 'Carlos'],
  membersText: 'Ana\nBruno\nCarlos',
};

function renderUnlocked(overrides = {}) {
  const onClose = overrides.onClose ?? vi.fn();
  const onApply = overrides.onApply ?? vi.fn();
  const utils = render(
    <AdminConfigModal
      isOpen={true}
      currentConfig={overrides.currentConfig ?? DEFAULT_CONFIG}
      onClose={onClose}
      onApply={onApply}
      adminPassword="secret"
      isSaving={overrides.isSaving ?? false}
    />
  );

  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'secret' } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

  return { ...utils, onClose, onApply };
}

describe('AdminConfigModal', () => {
  let confirmSpy;

  beforeEach(() => {
    confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  afterEach(() => {
    confirmSpy.mockRestore();
  });

  it('rejeita nomes duplicados ignorando acentos e maiúsculas e informa quais são', () => {
    const { onApply } = renderUnlocked({
      currentConfig: {
        ...DEFAULT_CONFIG,
        membersText: 'João\nMaria\njoao\nANA\nana',
      },
    });

    fireEvent.click(screen.getByRole('button', { name: /salvar e regerar escala/i }));

    expect(screen.getByText(/nomes duplicados encontrados/i)).toBeInTheDocument();
    expect(screen.getByText(/João \/ joao/i)).toBeInTheDocument();
    expect(screen.getByText(/ANA \/ ana/i)).toBeInTheDocument();
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(onApply).not.toHaveBeenCalled();
  });

  it('rejeita período sem sexta-feira', () => {
    const { onApply } = renderUnlocked({
      currentConfig: {
        ...DEFAULT_CONFIG,
        startDate: '2026-03-02',
        endDate: '2026-03-05',
      },
    });

    fireEvent.click(screen.getByRole('button', { name: /salvar e regerar escala/i }));

    expect(screen.getByText(/não contém nenhuma sexta-feira/i)).toBeInTheDocument();
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(onApply).not.toHaveBeenCalled();
  });

  it('pede confirmação antes de substituir a escala e respeita cancelamento', () => {
    confirmSpy.mockReturnValueOnce(false);
    const { onApply } = renderUnlocked();

    fireEvent.click(screen.getByRole('button', { name: /salvar e regerar escala/i }));

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(confirmSpy.mock.calls[0][0]).toMatch(/escala atual será apagada/i);
    expect(onApply).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: /salvar e regerar escala/i }));

    expect(confirmSpy).toHaveBeenCalledTimes(2);
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it('fecha com Esc quando não está salvando e ignora Esc durante o salvamento', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <AdminConfigModal
        isOpen={true}
        currentConfig={DEFAULT_CONFIG}
        onClose={onClose}
        onApply={vi.fn()}
        adminPassword="secret"
        isSaving={true}
      />
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();

    rerender(
      <AdminConfigModal
        isOpen={true}
        currentConfig={DEFAULT_CONFIG}
        onClose={onClose}
        onApply={vi.fn()}
        adminPassword="secret"
        isSaving={false}
      />
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
