// The small server behind the pages: company lookup, and a feedback board that a person checks first.
// It stores no names, email addresses, prices or IP addresses.
import * as ch from './companies-house.mjs';
import { suggestions } from './learn.mjs';
import { json, fail, same, limit } from './http.mjs';
import { visitor, moderator, tidy } from './feedback.mjs';
export { flags } from './feedback.mjs';

const KINDS = ['helpful', 'too-worried', 'too-calm', 'idea', 'problem', 'reply'];

async function admin(request, env, path) {
  await limit(env.ADMIN_LIMIT, request, true);
  const given = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if ((env.ADMIN_KEY || '').length < 20) throw fail(503, 'Set an ADMIN_KEY of at least 20 characters');
  if (!await same(given, env.ADMIN_KEY)) throw fail(401, 'That key is not right');
  return moderator(request, env, path, rows => ({ suggestions: suggestions(rows.filter(r => r.status === 'public')) }));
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
  const found = env.DB && await visitor(request, env, path, { kinds: KINDS, on: { comments, replies: env.REPLIES !== 'off' } });
  if (found) return found;
  if ((path === '/api/search' || path === '/api/company') && request.method === 'GET') return company(request, env, url);
  throw fail(404, 'Not found');
}

export default {
  async scheduled(event, env) { if (env.DB) await tidy(env.DB); },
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
