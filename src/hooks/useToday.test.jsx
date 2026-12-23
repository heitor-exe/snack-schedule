import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useToday } from './useToday';

describe('useToday', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('atualiza quando o dia vira à meia-noite', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 10, 23, 59, 50));

    const { result } = renderHook(() => useToday());
    expect(result.current.getDate()).toBe(10);

    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    expect(result.current.getDate()).toBe(11);
  });

  it('atualiza quando o app volta ao primeiro plano em outro dia', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 10, 12, 0, 0));

    const { result } = renderHook(() => useToday());
    expect(result.current.getDate()).toBe(10);

    vi.setSystemTime(new Date(2026, 2, 12, 9, 0, 0));
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(result.current.getDate()).toBe(12);
  });
});
