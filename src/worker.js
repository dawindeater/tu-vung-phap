/* Máy chủ của web Từ Vựng Pháp: đăng nhập Google và lưu tiến độ. Trang tĩnh do Cloudflare phục vụ (ASSETS). */
const SESSION_DAYS = 60;
const MAX_BODY = 64 * 1024;
const COOKIE = '__Host-fv';

const enc = new TextEncoder();
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers },
  });
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const b64urlBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const b64urlJson = (s) => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));

/* ---------- kiểm tra mã đăng nhập của Google ---------- */
let keyCache = { keys: null, until: 0 };
async function googleKey(kid, env) {
  const find = () => keyCache.keys && keyCache.keys.find((k) => k.kid === kid);
  if (Date.now() < keyCache.until && find()) return find();
  const res = await fetch(env.GOOGLE_JWKS_URL || 'https://www.googleapis.com/oauth2/v3/certs');
  if (!res.ok) throw new Error('jwks ' + res.status);
  const age = /max-age=(\d+)/.exec(res.headers.get('cache-control') || '');
  keyCache = { keys: (await res.json()).keys, until: Date.now() + (age ? +age[1] : 300) * 1000 };
  return find();
}
async function verifyGoogle(credential, env) {
  const parts = String(credential || '').split('.');
  if (parts.length !== 3) return null;
  let header, claims, sig;
  try {
    header = b64urlJson(parts[0]);
    claims = b64urlJson(parts[1]);
    sig = b64urlBytes(parts[2]);
  } catch { return null; }
  if (header.alg !== 'RS256') return null;
  const jwk = await googleKey(header.kid, env);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, enc.encode(parts[0] + '.' + parts[1])))) return null;
  if (claims.iss !== 'https://accounts.google.com' && claims.iss !== 'accounts.google.com') return null;
  if (claims.aud !== env.GOOGLE_CLIENT_ID) return null;
  if (!(claims.exp * 1000 > Date.now())) return null;
  return typeof claims.sub === 'string' && claims.sub ? claims.sub : null;
}

/* ---------- phiên đăng nhập ---------- */
const cookie = (value, maxAge) => `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
async function currentSession(req, env) {
  const m = new RegExp('(?:^|;\\s*)' + COOKIE + '=([0-9a-f]{64})(?:;|$)').exec(req.headers.get('cookie') || '');
  if (!m) return null;
  const hash = await sha256(m[1]);
  const row = await env.DB.prepare('SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?').bind(hash, Date.now()).first();
  return row ? { userId: row.user_id, hash } : null;
}

/* ---------- tiến độ: chỉ nhận đúng các trường đã biết, giá trị là số ---------- */
const int = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v)) || 0));
function cleanProgress(d) {
  if (!d || typeof d !== 'object') return null;
  const out = { progress: {}, days: {}, pet: { food: 0, fed: 0, v: 2 } };
  for (const [k, v] of Object.entries(d.progress || {}).slice(0, 2000)) {
    if (/^t\d{1,3}-b\d{1,3}$/.test(k) && v && typeof v === 'object') out.progress[k] = { best: int(v.best, 10), tries: int(v.tries, 1e6) };
  }
  for (const k of Object.keys(d.days || {}).sort().slice(-120)) if (/^\d{4}-\d{2}-\d{2}$/.test(k)) out.days[k] = 1;
  const pet = d.pet && typeof d.pet === 'object' ? d.pet : {};
  out.pet.food = int(pet.food, 1e6);
  out.pet.fed = int(pet.fed, 1e6);
  return out;
}
const readProgress = async (env, userId) => {
  const row = await env.DB.prepare('SELECT data, version FROM progress WHERE user_id = ?').bind(userId).first();
  return { data: row ? JSON.parse(row.data) : null, version: row ? row.version : 0 };
};

async function readJson(req) {
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) return null;
  const text = await req.text();
  if (text.length > MAX_BODY) return null;
  try { return JSON.parse(text); } catch { return null; }
}

async function api(req, env, url) {
  const route = req.method + ' ' + url.pathname;
  /* Chặn trang khác gửi yêu cầu thay người dùng */
  if (req.method !== 'GET' && req.headers.get('origin') !== url.origin) return json({ error: 'origin' }, 403);

  if (route === 'POST /api/login') {
    if (!env.GOOGLE_CLIENT_ID) return json({ error: 'not_configured' }, 503);
    const body = await readJson(req);
    const sub = body && (await verifyGoogle(body.credential, env));
    if (!sub) return json({ error: 'invalid_credential' }, 401);
    const now = Date.now(), token = randomHex(32), hash = await sha256(token);
    const user = await env.DB.prepare(
      'INSERT INTO users (id, google_sub, created_at, last_login_at) VALUES (?1, ?2, ?3, ?3) ON CONFLICT(google_sub) DO UPDATE SET last_login_at = ?3 RETURNING id',
    ).bind(randomHex(8), sub, now).first();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?').bind(user.id, now),
      env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(hash, user.id, now + SESSION_DAYS * 864e5),
    ]);
    return json({ user: user.id, ...(await readProgress(env, user.id)) }, 200, { 'set-cookie': cookie(token, SESSION_DAYS * 86400) });
  }

  const session = await currentSession(req, env);
  if (route === 'GET /api/me') {
    const clientId = env.GOOGLE_CLIENT_ID || '';
    if (!session) return json({ user: null, clientId });
    return json({ user: session.userId, clientId, ...(await readProgress(env, session.userId)) });
  }
  if (route === 'POST /api/logout') {
    if (session) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(session.hash).run();
    return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
  }
  if (!session) return json({ error: 'login_required' }, 401);

  if (route === 'PUT /api/progress') {
    const body = await readJson(req);
    const data = body && cleanProgress(body.data);
    /* user: tài khoản mà trình duyệt nghĩ là đang dùng; khác nhau thì không ghi, tránh lẫn dữ liệu */
    if (!data || !Number.isInteger(body.version) || body.user !== session.userId) return json({ error: 'bad_request' }, 400);
    const row = await env.DB.prepare(
      body.version === 0
        ? 'INSERT INTO progress (user_id, data, version, updated_at) VALUES (?1, ?2, ?3 + 1, ?4) ON CONFLICT(user_id) DO NOTHING RETURNING version'
        : 'UPDATE progress SET data = ?2, version = version + 1, updated_at = ?4 WHERE user_id = ?1 AND version = ?3 RETURNING version',
    ).bind(session.userId, JSON.stringify(data), body.version, Date.now()).first();
    /* Máy khác đã ghi trước: trả bản mới nhất để trình duyệt gộp rồi gửi lại */
    if (!row) return json({ error: 'conflict', ...(await readProgress(env, session.userId)) }, 409);
    return json({ version: row.version });
  }
  if (route === 'DELETE /api/account') {
    await env.DB.batch(['sessions', 'progress'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(session.userId))
      .concat(env.DB.prepare('DELETE FROM users WHERE id = ?').bind(session.userId)));
    return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
  }
  return json({ error: 'not_found' }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env, url);
    } catch (e) {
      console.error(url.pathname, e && e.message);
      return json({ error: 'server' }, 500);
    }
  },
};
