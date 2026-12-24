import { describe, it, expect, vi, afterEach } from 'vitest';

describe('supabaseClient', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('exporta null sem lançar erro quando variáveis do Supabase estão ausentes', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    vi.resetModules();

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const mod = await import('./supabaseClient');
      expect(mod.supabase).toBeNull();
      expect(mod.isSupabaseConfigured).toBe(false);
    } finally {
      warnSpy.mockRestore();
    }
  });
});
