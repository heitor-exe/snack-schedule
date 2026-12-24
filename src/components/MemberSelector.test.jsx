import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MemberSelector from './MemberSelector';

describe('MemberSelector', () => {
  it('não fecha ao clicar dentro do diálogo, mas fecha ao clicar no fundo ou pressionar Esc', () => {
    const onClose = vi.fn();
    const onSelect = vi.fn();

    render(
      <MemberSelector
        isOpen={true}
        members={['Ana', 'Bruno']}
        selectedMember=""
        onSelect={onSelect}
        onClose={onClose}
      />
    );

    // Clicar dentro do diálogo não deve fechar
    fireEvent.click(screen.getByRole('dialog', { name: /seleção de membro/i }));
    fireEvent.click(screen.getByText('Quem É Você?'));
    expect(onClose).not.toHaveBeenCalled();

    // Clicar no fundo (backdrop) fecha
    fireEvent.click(screen.getByRole('presentation'));
    expect(onClose).toHaveBeenCalledTimes(1);

    // Pressionar Esc fecha
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('seleciona membro ao clicar no botão do nome', () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();

    render(
      <MemberSelector
        isOpen={true}
        members={['Ana', 'Bruno']}
        selectedMember=""
        onSelect={onSelect}
        onClose={onClose}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ana' }));
    expect(onSelect).toHaveBeenCalledWith('Ana');
    expect(onClose).not.toHaveBeenCalled();
  });
});
