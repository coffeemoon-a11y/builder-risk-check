// Runs the real server code against a real SQLite database with the same migrations.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker, { flags } from '../src/worker.mjs';
import { suggestions } from '../src/learn.mjs';

const KEY = 'a-long-test-key-for-admin';
function env(over = {}) {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(new URL('../migrations/0001_comments.sql', import.meta.url), 'utf8'));
  const prepare = sql => { let a = []; const s = db.prepare(sql); const o = { bind: (...x) => (a = x, o), first: async () => s.get(...a), all: async () => ({ results: s.all(...a) }), run: async () => ({ meta: { changes: Number(s.run(...a).changes) } }) }; return o; };
  return { DB: { prepare }, ADMIN_KEY: KEY, ASSETS: { fetch: async () => new Response('page') }, raw: db, ...over };
}
const call = async (e, path, method = 'GET', body, headers = {}) => {
  const r = await worker.fetch(new Request('https://x.test' + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body && JSON.stringify(body) }), e);
  return { status: r.status, body: await r.json() };
};
const auth = { Authorization: 'Bearer ' + KEY };
const say = (body, over = {}) => ({ kind: 'helpful', body, ...over });

test('a comment is private until a person approves it, and can be hidden again', async () => {
  const e = env(), { status, body: c } = await call(e, '/api/comments', 'POST', say('Useful'));
  assert.equal(status, 201);
  assert.deepEqual((await call(e, '/api/comments')).body, []);
  await call(e, '/api/admin/comments/' + c.id, 'PATCH', { status: 'public' }, auth);
  const pub = (await call(e, '/api/comments')).body;
  assert.equal(pub.length, 1); assert.deepEqual(Object.keys(pub[0]).sort(), ['body', 'created', 'id', 'kind']);
  await call(e, '/api/admin/comments/' + c.id, 'PATCH', { status: 'hidden' }, auth);
  assert.deepEqual((await call(e, '/api/comments')).body, []);
});
test('admin needs the right key, and a short key switches admin and comments off', async () => {
  const e = env();
  assert.equal((await call(e, '/api/admin/comments')).status, 401);
  assert.equal((await call(e, '/api/admin/comments', 'GET', null, { Authorization: 'Bearer wrong' })).status, 401);
  const weak = env({ ADMIN_KEY: 'short' });
  assert.equal((await call(weak, '/api/admin/comments', 'GET', null, { Authorization: 'Bearer short' })).status, 503);
  assert.equal((await call(weak, '/api/features')).body.comments, false);
});
test('comments can be switched off, and people can still delete their own', async () => {
  const e = env(), { body: c } = await call(e, '/api/comments', 'POST', say('Mine'));
  await call(e, '/api/admin/comments/' + c.id, 'PATCH', { status: 'public' }, auth);
  const off = { ...e, COMMENTS: 'off' };
  assert.equal((await call(off, '/api/features')).body.comments, false);
  assert.equal((await call(off, '/api/comments')).status, 503);
  assert.equal((await call(off, '/api/comments', 'POST', say('New'))).status, 503);
  assert.equal((await call(off, '/api/admin/comments', 'GET', null, auth)).body.comments.length, 1);
  assert.equal((await call(off, '/api/comments/' + c.id, 'DELETE', { token: c.token })).status, 200);
});
test('the hosting settings keep the promise that no visitor addresses are stored', () => {
  const c = fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  assert.match(c, /"observability": \{ "enabled": false \}/);
});
test('only the sender can delete a comment', async () => {
  const e = env(), { body: c } = await call(e, '/api/comments', 'POST', say('Mine'));
  assert.equal((await call(e, '/api/comments/' + c.id, 'DELETE', { token: 'guess' })).status, 404);
  assert.equal((await call(e, '/api/comments/' + c.id, 'DELETE', { token: c.token })).status, 200);
  assert.equal(e.raw.prepare('SELECT COUNT(*) n FROM comments').get().n, 0);
});
test('bad comments are refused', async () => {
  const e = env();
  for (const b of [say(''), say('   '), say('x'.repeat(1001)), say('hi', { kind: 'other' }), { kind: 'helpful' }]) assert.equal((await call(e, '/api/comments', 'POST', b)).status, 400);
  assert.equal((await call(e, '/api/comments', 'POST', say('hi'), { Origin: 'https://elsewhere.test' })).status, 403);
  assert.equal((await call(e, '/api/comments', 'POST', say('buy now', { website: 'spam' }))).status, 201);
  assert.equal(e.raw.prepare('SELECT COUNT(*) n FROM comments').get().n, 0);
});
test('only known, harmless details are kept with a comment', async () => {
  const e = env();
  await call(e, '/api/comments', 'POST', say('ok', { about: { level: 'high', signs: ['paid-ahead', '<b>', 7, 'paid-ahead'], price: 9000 } }));
  const r = e.raw.prepare('SELECT * FROM comments').get();
  assert.equal(r.signs, '["paid-ahead"]'); assert.ok(!JSON.stringify(r).includes('9000'));
  assert.match(r.created, /^\d{4}-\d\d-\d\d$/);
});
test('the rate limit stops a flood', async () => {
  assert.equal((await call(env({ COMMENT_LIMIT: { limit: async () => ({ success: false }) } }), '/api/comments', 'POST', say('hi'))).status, 429);
});
test('comments that may name someone are flagged', () => {
  assert.deepEqual(flags('Smith Builders Ltd took my money'), ['may name a business']);
  assert.ok(flags('ring me on 07700 900123').includes('phone or account number'));
  assert.ok(flags('he is a crook').includes('accusation'));
  assert.deepEqual(flags('I paid £5,000 and the plastering was not done'), []);
});
test('comments only suggest rule changes, and only with enough of them', () => {
  const rows = (n, kind) => Array.from({ length: n }, (_, i) => ({ id: kind + i, kind, level: 'medium', signs: ['cash'] }));
  assert.deepEqual(suggestions(rows(9, 'too-worried')), []);
  assert.match(suggestions([...rows(7, 'too-worried'), ...rows(3, 'helpful')])[0].text, /count for less: 7 of 10/);
  assert.deepEqual(suggestions([...rows(5, 'too-worried'), ...rows(5, 'helpful')]), []);
  const missed = suggestions([{ id: 'a', kind: 'too-calm', level: 'low', signs: [] }]);
  assert.equal(missed.length, 1); assert.ok(missed[0].urgent);
});
test('without a Companies House key, lookup is off and the page still works', async () => {
  const e = env();
  assert.equal((await call(e, '/api/search?q=x')).status, 503);
  assert.equal((await call(e, '/api/features')).body.lookup, false);
  assert.equal(await (await worker.fetch(new Request('https://x.test/'), e)).text(), 'page');
});
