// Vercel Cron & GitHub Actions target (see vercel.json and .github/workflows/supabase-keepalive.yml).
// Performs a real write + read on keepalive_heartbeat so the free-tier Supabase
// project never reaches the 7-day inactivity limit that pauses it.

export default async function handler(req, res) {
  // Vercel / GitHub Actions sends this header when CRON_SECRET is set.
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && req.headers?.authorization !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ ok: false, error: 'unauthorized' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL?.replace(/\/+$/, '');
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(500).json({ ok: false, error: 'missing Supabase env vars' });
  }

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/keepalive_heartbeat?id=eq.1`, {
      method: 'PATCH',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({ last_ping_at: new Date().toISOString() }),
    });

    if (!response.ok) {
      const body = await response.text();
      console.error('Supabase keep-alive failed:', response.status, body);
      return res.status(502).json({ ok: false, status: response.status });
    }

    const rows = await response.json();
    const heartbeat = Array.isArray(rows) ? rows[0] : null;
    if (!heartbeat) {
      console.error('Supabase keep-alive updated 0 rows');
      return res.status(502).json({ ok: false, error: 'heartbeat row not found' });
    }

    return res.status(200).json({
      ok: true,
      last_ping_at: heartbeat.last_ping_at,
      ping_count: heartbeat.ping_count,
    });
  } catch (error) {
    console.error('Supabase keep-alive error:', error);
    return res.status(502).json({ ok: false, error: error.message });
  }
}
