import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import PwaInstallBanner from './PwaInstallBanner';

describe('PwaInstallBanner', () => {
  it('exibe o banner imediatamente quando recebe deferredInstallPrompt capturado antes do mount', () => {
    const promptEvent = {
      prompt: vi.fn(),
      userChoice: Promise.resolve({ outcome: 'dismissed' }),
    };

    render(<PwaInstallBanner deferredInstallPrompt={promptEvent} />);

    expect(screen.getByRole('dialog', { name: /instalar aplicativo/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /instalar app/i })).toBeInTheDocument();
  });

  it('exibe o banner quando beforeinstallprompt dispara após o mount', () => {
    render(<PwaInstallBanner deferredInstallPrompt={null} />);

    expect(screen.queryByRole('dialog', { name: /instalar aplicativo/i })).not.toBeInTheDocument();

    const event = new Event('beforeinstallprompt');
    event.preventDefault = vi.fn();
    event.prompt = vi.fn();
    event.userChoice = Promise.resolve({ outcome: 'accepted' });

    act(() => {
      window.dispatchEvent(event);
    });

    expect(screen.getByRole('dialog', { name: /instalar aplicativo/i })).toBeInTheDocument();
  });
});
