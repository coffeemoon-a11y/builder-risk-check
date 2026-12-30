// The small server behind the page: company lookup, and comments that a person checks first.
// It stores no names, email addresses, prices or IP addresses.
import * as ch from './companies-house.mjs';
import { suggestions } from './learn.mjs';

const KINDS = ['helpful', 'too-worried', 'too-calm', 'idea'], LEVELS = ['high', 'medium', 'low', 'unsure'];
const MAX_PENDING = 500, MAX_BODY = 1000;

const json = (body, status = 200, extra = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra } });
const fail = (status, error) => Object.assign(new Error(error), { status });
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const same = async (a, b) => (await sha(a)) === (await sha(b)); // comparing hashes gives nothing away through timing

async function limit(binding, request) {
  if (!binding) return;
  const { success } = await binding.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' });
  if (!success) throw fail(429, 'Too many tries. Wait a minute and try again.');
}

async function readJson(request) {
  if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) throw fail(415, 'Send JSON');
  const text = await request.text();
  if (text.length > 6000) throw fail(413, 'That is too long');
  let v; try { v = JSON.parse(text); } catch { throw fail(400, 'That is not valid JSON'); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw fail(400, 'That is not valid');
  return v;
}

// Hints for the person checking. They never publish or reject anything by themselves.
export function flags(body) {
  const out = [];
  if (/\S+@\S+\.\S+/.test(body)) out.push('email address');
  if (/(?:\+?\d[\s-]?){9,}/.test(body)) out.push('phone or account number');
  if (/https?:|www\.|\.(?:com|co\.uk|uk)\b/i.test(body)) out.push('link');
  if (/\b(?:ltd|limited|plc|llp|builders|& sons?|and sons?)\b/i.test(body)) out.push('may name a business');
  if (/\b(?:mr|mrs|ms)\.? [A-Z]/.test(body)) out.push('may name a person');
  if (/\b(?:fraud\w*|scam\w*|crook\w*|thief|thieves|stole|conman|con man|cowboy|criminal)\b/i.test(body)) out.push('accusation');
  return out;
}

async function addComment(request, env) {
  await limit(env.COMMENT_LIMIT, request);
  const v = await readJson(request), body = typeof v.body === 'string' ? v.body.trim() : '';
  if (v.website) return json({ id: crypto.randomUUID(), token: crypto.randomUUID() }, 201); // a bot filled the hidden box
  if (!KINDS.includes(v.kind)) throw fail(400, 'Choose what your comment is about');
  if (!body) throw fail(400, 'Write a comment first');
  if (body.length > MAX_BODY) throw fail(400, `Keep it under ${MAX_BODY} characters`);
  const about = v.about && typeof v.about === 'object' ? v.about : {};
  const level = LEVELS.includes(about.level) ? about.level : null;
  const signs = level && Array.isArray(about.signs) ? [...new Set(about.signs)].filter(s => typeof s === 'string' && /^[a-z-]{2,30}$/.test(s)).slice(0, 30) : [];
  const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM comments WHERE status = 'pending'").first();
  if (n >= MAX_PENDING) throw fail(503, 'Comments are full for now. Please try again another day.');
  const id = crypto.randomUUID(), token = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO comments (id, created, kind, body, level, signs, flags, token_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, new Date().toISOString().slice(0, 10), v.kind, body, level, JSON.stringify(signs), JSON.stringify(flags(body)), await sha(token)).run();
  return json({ id, token }, 201);
}

async function deleteOwn(request, env, id) {
  await limit(env.COMMENT_LIMIT, request);
  const { token } = await readJson(request);
  const r = typeof token === 'string' && await env.DB.prepare('DELETE FROM comments WHERE id = ? AND token_hash = ?').bind(id, await sha(token)).run();
  if (!r || !r.meta.changes) throw fail(404, 'That comment was not found');
  return json({ ok: true });
}

async function admin(request, env, path) {
  await limit(env.ADMIN_LIMIT, request);
  const given = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if ((env.ADMIN_KEY || '').length < 20) throw fail(503, 'Set an ADMIN_KEY of at least 20 characters');
  if (!await same(given, env.ADMIN_KEY)) throw fail(401, 'That key is not right');
  const parse = r => ({ ...r, signs: JSON.parse(r.signs), flags: JSON.parse(r.flags) });
  if (path === '/api/admin/comments' && request.method === 'GET') {
    const { results } = await env.DB.prepare("SELECT id, created, kind, body, level, signs, flags, status FROM comments ORDER BY status = 'pending' DESC, created DESC LIMIT 1000").all();
    const rows = results.map(parse);
    return json({ comments: rows, suggestions: suggestions(rows.filter(r => r.status === 'public')) });
  }
  const id = path.match(/^\/api\/admin\/comments\/([0-9a-f-]{36})$/)?.[1];
  if (!id) throw fail(404, 'Not found');
  if (request.method === 'DELETE') { await env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(id).run(); return json({ ok: true }); }
  if (request.method === 'PATCH') {
    const { status } = await readJson(request);
    if (!['public', 'hidden'].includes(status)) throw fail(400, 'Status must be public or hidden');
    const r = await env.DB.prepare('UPDATE comments SET status = ? WHERE id = ?').bind(status, id).run();
    if (!r.meta.changes) throw fail(404, 'That comment was not found');
    return json({ ok: true });
  }
  throw fail(405, 'Not supported');
}

async function company(request, env, url) {
  if (!env.COMPANIES_HOUSE_KEY) throw fail(503, 'Company lookup is switched off');
  await limit(env.LOOKUP_LIMIT, request);
  const get = ch.client(env.COMPANIES_HOUSE_KEY);
  if (url.pathname === '/api/search') {
    const q = (url.searchParams.get('q') || '').trim().slice(0, 100);
    if (!q) throw fail(400, 'Type a company name');
    return json(await ch.search(get, q));
  }
  const n = (url.searchParams.get('number') || '').toUpperCase();
  if (!/^[A-Z0-9]{8}$/.test(n)) throw fail(400, 'That is not a company number');
  const f = await ch.facts(get, n);
  if (!f) throw fail(404, 'Company not found');
  return json(f);
}

async function route(request, env) {
  const url = new URL(request.url), path = url.pathname, origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) throw fail(403, 'Not allowed from another site');
  const comments = env.COMMENTS !== 'off' && !!env.DB && (env.ADMIN_KEY || '').length >= 20; // no key means nobody could check them
  if (path === '/api/features') return json({ lookup: !!env.COMPANIES_HOUSE_KEY, comments });
  if (path.startsWith('/api/admin/')) return admin(request, env, path);
  if (path === '/api/comments' && !comments) throw fail(503, 'Comments are switched off for now');
  if (path === '/api/comments' && request.method === 'GET') {
    const { results } = await env.DB.prepare("SELECT id, created, kind, body FROM comments WHERE status = 'public' ORDER BY created DESC LIMIT 50").all();
    return json(results);
  }
  if (path === '/api/comments' && request.method === 'POST') return addComment(request, env);
  const own = path.match(/^\/api\/comments\/([0-9a-f-]{36})$/)?.[1];
  if (own && request.method === 'DELETE') return deleteOwn(request, env, own);
  if ((path === '/api/search' || path === '/api/company') && request.method === 'GET') return company(request, env, url);
  throw fail(404, 'Not found');
}

export default {
  async fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try { return await route(request, env); }
    catch (e) {
      if (!e.status) console.error(e);
      // A bad key at Companies House is our problem, not the visitor's, so don't pass a 401 on.
      const lookup = /Companies House/.test(e.message);
      return json({ error: e.status ? (lookup ? 'Company lookup is not working. Use the public register instead.' : e.message) : 'Something went wrong. Try again later.' }, lookup ? 502 : e.status || 500);
    }
  }
};
