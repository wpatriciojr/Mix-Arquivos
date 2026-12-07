// Worker de métricas anônimas do Escala5x2.
// POST /collect  {evt, id, ts}  -> conta o evento do dia e visitantes únicos do dia
// GET  /stats?days=30           -> resumo (exige header Authorization: Bearer <STATS_TOKEN>)
// Obs.: o KV não é atômico; as contagens são aproximadas (suficiente para validar demanda).

const EVENTS = new Set(['abrir', 'gerar_escala', 'baixar_csv', 'quero_testar']);

const cors = (env, req) => {
  const origin = req.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : (allowed[0] || 'null'),
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
  };
};
const json = (obj, status, headers) =>
  new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json', ...headers } });
const day = (ms) => new Date(ms).toISOString().slice(0, 10);

export default {
  async fetch(req, env) {
    const h = cors(env, req);
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });

    if (url.pathname === '/collect' && req.method === 'POST') {
      let b;
      try { b = await req.json(); } catch { return json({ error: 'json' }, 400, h); }
      const evt = String(b.evt || '');
      const id = String(b.id || '').slice(0, 40);
      if (!EVENTS.has(evt) || !/^[a-z0-9]{6,40}$/.test(id)) return json({ error: 'invalid' }, 400, h);
      const d = day(Date.now());
      const k = `c:${d}:${evt}`;
      const n = parseInt((await env.STATS.get(k)) || '0', 10) + 1;
      await env.STATS.put(k, String(n), { expirationTtl: 60 * 60 * 24 * 400 });
      const uk = `u:${d}:${id}`;
      if (!(await env.STATS.get(uk))) await env.STATS.put(uk, '1', { expirationTtl: 60 * 60 * 24 * 40 });
      return json({ ok: true }, 200, h);
    }

    if (url.pathname === '/stats' && req.method === 'GET') {
      const auth = req.headers.get('Authorization') || '';
      if (!env.STATS_TOKEN || auth !== `Bearer ${env.STATS_TOKEN}`) return json({ error: 'unauthorized' }, 401, h);
      const days = Math.min(90, Math.max(1, parseInt(url.searchParams.get('days') || '30', 10)));
      const out = [];
      for (let i = 0; i < days; i++) {
        const d = day(Date.now() - i * 864e5);
        const row = { dia: d };
        for (const e of EVENTS) row[e] = parseInt((await env.STATS.get(`c:${d}:${e}`)) || '0', 10);
        let cursor, uniq = 0;
        do {
          const r = await env.STATS.list({ prefix: `u:${d}:`, cursor });
          uniq += r.keys.length; cursor = r.list_complete ? undefined : r.cursor;
        } while (cursor);
        row.visitantes = uniq;
        out.push(row);
      }
      return json(out, 200, h);
    }
    return json({ error: 'not_found' }, 404, h);
  },
};
