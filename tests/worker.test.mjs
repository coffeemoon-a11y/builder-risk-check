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
  for (const f of ['0001_comments', '0002_feedback']) db.exec(fs.readFileSync(new URL(`../migrations/${f}.sql`, import.meta.url), 'utf8'));
  const prepare = sql => { let a = []; const s = db.prepare(sql); const o = { bind: (...x) => (a = x, o), first: async () => s.get(...a) ?? null, all: async () => ({ results: s.all(...a) }), run: async () => ({ meta: { changes: Number(s.run(...a).changes) } }) }; return o; };
  return { DB: { prepare }, ADMIN_KEY: KEY, ADMIN_LIMIT: { limit: async () => ({ success: true }) }, ASSETS: { fetch: async () => new Response('page') }, raw: db, ...over };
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
  assert.deepEqual((await call(e, '/api/feedback')).body.comments, []);
  await call(e, '/api/admin/comments/' + c.id, 'PATCH', { status: 'public' }, auth);
  const pub = (await call(e, '/api/feedback')).body.comments;
  assert.equal(pub.length, 1); assert.deepEqual(Object.keys(pub[0]).sort(), ['body', 'created', 'id', 'kind', 'parent', 'topic', 'votes']);
  await call(e, '/api/admin/comments/' + c.id, 'PATCH', { status: 'hidden' }, auth);
  assert.deepEqual((await call(e, '/api/feedback')).body.comments, []);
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
  assert.equal((await call(off, '/api/feedback')).status, 503);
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
const V = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const post = async (e, body, over) => { const { body: c } = await call(e, '/api/comments', 'POST', say(body, over)); await call(e, '/api/admin/comments/' + c.id, 'PATCH', { status: 'public' }, auth); return c; };
const group = async (e, ids, title = 'Photos') => (await call(e, '/api/admin/topics', 'POST', { title, ids }, auth)).body.id;
const look = async e => (await call(e, '/api/feedback')).body;

test('replies wait for approval, stay one level deep and can be switched off', async () => {
  const e = env(), a = await post(e, 'Add photos'), { body: r } = await call(e, '/api/comments', 'POST', say('Me too', { kind: 'reply', parent: a.id }));
  assert.equal((await look(e)).comments.length, 1);
  assert.equal((await call(e, '/api/comments', 'POST', say('x', { parent: r.id }))).status, 404); // not public yet
  await call(e, '/api/admin/comments/' + r.id, 'PATCH', { status: 'public' }, auth);
  const deep = await post(e, 'And me', { kind: 'reply', parent: r.id });
  assert.equal((await look(e)).comments.find(c => c.id === deep.id).parent, a.id);
  assert.equal((await call({ ...e, REPLIES: 'off' }, '/api/comments', 'POST', say('x', { parent: a.id }))).status, 403);
});
test('one phone has one vote, and counts once across a group', async () => {
  const e = env(), a = await post(e, 'Add photos'), b = await post(e, 'Pictures please'), v = (target, voter, val = 1, fix) => call(e, '/api/vote', 'POST', { target, voter: V(voter), v: val, fix });
  await v(a.id, 1); await v(a.id, 1); assert.equal((await v(a.id, 2)).body.votes, 2); assert.equal((await v(a.id, 2, 0)).body.votes, 1);
  await v(b.id, 1); await v(b.id, 3);
  const t = await group(e, [a.id, b.id]); assert.equal((await v(t, 1)).body.votes, 2);
  for (const bad of [[a.id, 1, 5], [V(9), 1, 1], [a.id, 1, -1], [t, 1, 1, true]]) assert.ok((await v(...bad)).status >= 400);
  assert.ok(!JSON.stringify(e.raw.prepare('SELECT * FROM votes').all()).includes(V(1)));
});
test('a hidden or waiting comment takes no votes', async () => {
  const e = env(), { body: c } = await call(e, '/api/comments', 'POST', say('Wait'));
  assert.equal((await call(e, '/api/vote', 'POST', { target: c.id, voter: V(1), v: 1 })).status, 404);
});
test('people are told as their comment moves on, and only with the right secret', async () => {
  const e = env(), a = await post(e, 'Add photos'), t = await group(e, [a.id]), set = v => call(e, '/api/admin/topics/' + t, 'PATCH', v, auth), mine = async token => (await call(e, '/api/mine', 'POST', { list: [{ id: a.id, token }] })).body[0];
  assert.equal((await mine(a.token)).stage, 'listening');
  assert.equal((await set({ status: 'proposed' })).status, 400); assert.equal((await set({ status: 'done' })).status, 400); // both need words
  await set({ status: 'proposed', solution: 'A photo button' }); assert.equal((await mine(a.token)).solution, 'A photo button');
  await set({ status: 'done', note: 'Out today' }); const m = await mine(a.token); assert.deepEqual([m.stage, m.note, m.title], ['done', 'Out today', 'Photos']);
  assert.deepEqual(await mine('guess'), { id: a.id, status: 'gone' });
});
test('changing a proposal clears the votes about the old one', async () => {
  const e = env(), t = await group(e, []), set = v => call(e, '/api/admin/topics/' + t, 'PATCH', v, auth); await set({ status: 'proposed', solution: 'One' });
  await call(e, '/api/vote', 'POST', { target: t, voter: V(1), v: 1, fix: true }); await call(e, '/api/vote', 'POST', { target: t, voter: V(2), v: -1, fix: true });
  assert.deepEqual([(await look(e)).topics[0].yes, (await look(e)).topics[0].no], [1, 1]);
  await set({ note: 'x' }); assert.equal((await look(e)).topics[0].yes, 1); await set({ solution: 'Two' }); assert.equal((await look(e)).topics[0].yes, 0);
});
test('people can report a comment, and ask again about their own hidden one', async () => {
  const e = env(), a = await post(e, 'Hmm'); await call(e, '/api/report', 'POST', { target: a.id, why: 'names' });
  await call(e, '/api/admin/comments/' + a.id, 'PATCH', { status: 'hidden', reason: 'It names someone' }, auth);
  assert.equal((await call(e, '/api/mine', 'POST', { list: [{ id: a.id, token: a.token }] })).body[0].reason, 'It names someone');
  assert.equal((await call(e, '/api/report', 'POST', { target: a.id, why: 'other' })).status, 404); assert.equal((await call(e, '/api/report', 'POST', { target: a.id, token: a.token, body: 'Why?' })).status, 201);
  assert.deepEqual((await call(e, '/api/admin/comments', 'GET', null, auth)).body.reports.map(r => r.why), ['names', 'again']);
});
test('a reply can be reported, hidden, asked about again and put back', async () => {
  const e = env(), a = await post(e, 'Add photos'), r = await post(e, 'Me too', { kind: 'reply', parent: a.id }), set = v => call(e, '/api/admin/comments/' + r.id, 'PATCH', v, auth), mine = async () => (await call(e, '/api/mine', 'POST', { list: [{ id: r.id, token: r.token }] })).body[0];
  assert.equal((await call(e, '/api/report', 'POST', { target: r.id, why: 'illegal' })).status, 201);
  await set({ status: 'hidden', reason: 'It names someone' }); assert.ok(!(await look(e)).comments.some(c => c.id === r.id)); assert.deepEqual([(await mine()).status, (await mine()).reason], ['hidden', 'It names someone']);
  assert.equal((await call(e, '/api/report', 'POST', { target: r.id, token: r.token, body: 'It is a street' })).status, 201); assert.equal((await call(e, '/api/report', 'POST', { target: r.id, token: 'guess' })).status, 404);
  assert.deepEqual((await call(e, '/api/admin/comments', 'GET', null, auth)).body.reports.map(x => [x.target, x.why]), [[r.id, 'illegal'], [r.id, 'again']]);
  await set({ status: 'public' }); assert.ok((await look(e)).comments.some(c => c.id === r.id)); assert.equal((await mine()).status, 'public');
});
test('replies come down with the comment they answer, come back with it, and go when it is deleted', async () => {
  const e = env(), a = await post(e, 'First'), r = await post(e, 'Second', { kind: 'reply', parent: a.id }), q = (await call(e, '/api/comments', 'POST', say('Third', { kind: 'reply', parent: a.id }))).body, set = (id, status) => call(e, '/api/admin/comments/' + id, 'PATCH', { status }, auth), shown = async () => (await look(e)).comments.map(c => c.body).sort();
  const mine = async c => (await call(e, '/api/mine', 'POST', { list: [{ id: c.id, token: c.token }] })).body[0], reply = parent => call(e, '/api/comments', 'POST', say('x', { kind: 'reply', parent }));
  assert.equal((await mine(a)).replies, 1); await set(a.id, 'hidden'); await set(q.id, 'public');
  assert.deepEqual(await shown(), []); assert.equal((await mine(r)).status, 'paused'); assert.equal((await mine(a)).replies, 0);
  assert.equal((await reply(a.id)).status, 404); assert.equal((await reply(r.id)).status, 404);
  assert.equal((await call(e, '/api/report', 'POST', { target: r.id, why: 'other' })).status, 404); assert.equal((await call(e, '/api/vote', 'POST', { target: r.id, voter: V(1), v: 1 })).status, 404);
  await set(a.id, 'public'); assert.deepEqual(await shown(), ['First', 'Second', 'Third']); assert.equal((await mine(r)).status, 'public');
  await call(e, '/api/report', 'POST', { target: r.id, why: 'other' }); const other = await post(e, 'Apart');
  assert.equal((await call(e, '/api/comments/' + a.id, 'DELETE', { token: a.token })).status, 200);
  assert.deepEqual(await shown(), ['Apart']); assert.equal((await mine(r)).status, 'gone'); assert.equal((await reply(r.id)).status, 404); assert.equal((await mine(other)).status, 'public');
  for (const t of ['comments', 'reports']) assert.equal(e.raw.prepare('SELECT COUNT(*) n FROM ' + t).get().n, t === 'comments' ? 1 : 0);
});
test('contact details are refused before they are stored', async () => {
  const e = env(); for (const b of ['mail me at a@b.test', 'ring 07700 900123', 'I live at SW1A 1AA']) assert.equal((await call(e, '/api/comments', 'POST', say(b))).status, 400);
  assert.equal(e.raw.prepare('SELECT COUNT(*) n FROM comments').get().n, 0); assert.ok(flags('at 12 Acacia Avenue').includes('may be an address'));
});
test('every moderator address needs the key', async () => {
  const e = env(), x = V(1); for (const [p, m] of [['comments', 'GET'], ['comments/' + x, 'PATCH'], ['comments/' + x, 'DELETE'], ['topics', 'POST'], ['topics/' + x, 'PATCH'], ['topics/' + x, 'DELETE'], ['reports/' + x, 'DELETE']]) assert.equal((await call(e, '/api/admin/' + p, m, m === 'GET' ? null : {}, {})).status, 401, p);
});
test('deleting a comment takes its votes with it, and ungrouping keeps comments', async () => {
  const e = env(), a = await post(e, 'One'), t = await group(e, [a.id]); await call(e, '/api/vote', 'POST', { target: a.id, voter: V(1), v: 1 });
  await call(e, '/api/admin/topics/' + t, 'DELETE', {}, auth); assert.equal((await look(e)).comments[0].topic, '');
  await call(e, '/api/comments/' + a.id, 'DELETE', { token: a.token }); assert.equal(e.raw.prepare('SELECT COUNT(*) n FROM votes').get().n, 0);
});
test('the moderator page stays shut without a rate limit, and long bodies are cut off', async () => {
  assert.equal((await call(env({ ADMIN_LIMIT: undefined }), '/api/admin/comments', 'GET', null, auth)).status, 503);
  const e = env(), stream = new ReadableStream({ pull(c) { c.enqueue(new TextEncoder().encode('x'.repeat(5000))); } });
  const r = await worker.fetch(new Request('https://x.test/api/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: stream, duplex: 'half' }), e); assert.equal(r.status, 413);
});
test('hidden comments go after 30 days, unless the writer asked again', async () => {
  const e = env(), made = []; for (const t of ['old', 'asked', 'new']) { const c = await post(e, t); await call(e, '/api/admin/comments/' + c.id, 'PATCH', { status: 'hidden' }, auth); made.push(c); }
  e.raw.prepare("UPDATE comments SET moved = '2026-01-01' WHERE body IN ('old', 'asked')").run(); await call(e, '/api/report', 'POST', { target: made[1].id, token: made[1].token });
  await worker.scheduled({}, e); assert.deepEqual(e.raw.prepare('SELECT body FROM comments ORDER BY body').all().map(x => x.body), ['asked', 'new']);
});
test('with replies off, approved replies are hidden too', async () => {
  const e = env(), a = await post(e, 'first'), ok = c => call(e, '/api/admin/comments/' + c.id, 'PATCH', { status: 'public' }, auth); await ok(a);
  const r = (await call(e, '/api/comments', 'POST', say('second', { parent: a.id }))).body; await ok(r); const off = { ...e, REPLIES: 'off' }, list = [{ id: a.id, token: a.token }];
  assert.equal((await call(e, '/api/feedback')).body.comments.length, 2); assert.deepEqual((await call(off, '/api/feedback')).body.comments.map(c => c.body), ['first']);
  assert.equal((await call(e, '/api/mine', 'POST', { list })).body[0].replies, 1); assert.equal((await call(off, '/api/mine', 'POST', { list })).body[0].replies, 0);
});
test('reports refuse contact details, and a list is not an id', async () => {
  const e = env(), a = await post(e, 'x'); await call(e, '/api/admin/comments/' + a.id, 'PATCH', { status: 'public' }, auth);
  assert.equal((await call(e, '/api/report', 'POST', { target: a.id, why: 'other', body: 'ring 07700 900123' })).status, 400);
  assert.equal((await call(e, '/api/vote', 'POST', { target: [a.id], v: 1, voter: a.id })).status, 400);
  assert.equal((await call(e, '/api/report', 'POST', { target: [a.id] })).status, 404); assert.equal((await call(e, '/api/comments', 'POST', say('y', { parent: [a.id] }))).status, 404);
});
test('comments nobody checked go after 60 days', async () => {
  const e = env(); for (const t of ['old', 'new']) await call(e, '/api/comments', 'POST', say(t)); e.raw.prepare("UPDATE comments SET created = '2026-01-01' WHERE body = 'old'").run();
  await worker.scheduled({}, e); assert.deepEqual(e.raw.prepare('SELECT body FROM comments').all().map(x => x.body), ['new']);
});
test('the rate limit stops a flood', async () => {
  assert.equal((await call(env({ COMMENT_LIMIT: { limit: async () => ({ success: false }) } }), '/api/comments', 'POST', say('hi'))).status, 429);
});
test('comments that may name someone are flagged', () => {
  assert.ok(flags('Smith Builders Ltd took my money').includes('may name a business'));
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
