// The feedback board. Nothing a visitor writes is public until the moderator approves it, replies included.
// It knows nothing about builders or tea, so another app can use it as it is: pass that app's kinds of comment.
// It stores no names, email addresses or IP addresses.
import { json, fail, sha, limit, readJson } from './http.mjs';

const LEVELS = ['high', 'medium', 'low', 'unsure'], TOPIC = ['listening', 'proposed', 'doing', 'done', 'no'], WHY = ['illegal', 'names', 'abuse', 'other'];
const MAX_PENDING = 500, MAX_BODY = 1000, isId = v => typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v);
const day = () => new Date().toISOString().slice(0, 10);
const words = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';

// Contact details are refused outright, so they are never stored. Everything else is a hint for the moderator.
const PRIVATE = [[/\S+@\S+\.\S+/, 'email address'], [/(?:\+?\d[\s-]?){9,}/, 'phone or account number'], [/\b[a-z]{1,2}\d[a-z\d]? ?\d[a-z]{2}\b/i, 'postcode']];
const refuse = body => { const no = PRIVATE.find(([r]) => r.test(body)); if (no) throw fail(400, `Please take out the ${no[1]}, then send it again.`); };
export function flags(body) {
  const out = PRIVATE.filter(([r]) => r.test(body)).map(([, t]) => t);
  if (/\b\d+[a-z]?,? (?:[a-z][\w’']+ ){1,3}(?:road|rd|street|st|avenue|ave|lane|close|drive|way|gardens|crescent|terrace|court|grove|mews)\b/i.test(body)) out.push('may be an address');
  if (/https?:|www\.|\.(?:com|co\.uk|uk)\b/i.test(body)) out.push('link');
  if (/\b(?:ltd|limited|plc|llp|builders|& sons?|and sons?)\b/i.test(body)) out.push('may name a business');
  if (/\b(?:mr|mrs|ms)\.? [A-Z]/.test(body) || /\b(?:called|named|builder|plumber|electrician|roofer|neighbour) [A-Z][a-z]/.test(body) || /[a-z,] [A-Z][a-z]+ [A-Z][a-z]+/.test(body)) out.push('may name a person');
  if (/\b(?:fraud\w*|scam\w*|crook\w*|thief|thieves|stole|conman|con man|cowboy|criminal)\b/i.test(body)) out.push('accusation');
  return out;
}

const one = (db, sql, ...a) => db.prepare(sql).bind(...a).first();
const all = async (db, sql, ...a) => (await db.prepare(sql).bind(...a).all()).results;
const run = async (db, sql, ...a) => (await db.prepare(sql).bind(...a).run()).meta.changes;

// A reply shows only while the comment it answers does, so it can't be read out of context or repeat what was taken down.
const SHOWN = "status = 'public' AND (parent = '' OR parent IN (SELECT id FROM comments WHERE status = 'public'))";

// Totals are kept on each row, so showing the board reads few rows. One phone counts once for a whole group.
async function count(db, target, topic) {
  await run(db, 'UPDATE comments SET votes = (SELECT COUNT(*) FROM votes WHERE target = ?1) WHERE id = ?1', target);
  if (topic) await run(db, `UPDATE topics SET votes = (SELECT COUNT(DISTINCT voter) FROM votes WHERE target = ?1 OR target IN (SELECT id FROM comments WHERE topic = ?1 AND status = 'public')),
    yes = (SELECT COUNT(*) FROM votes WHERE target = ?1 || ':fix' AND v = 1), no = (SELECT COUNT(*) FROM votes WHERE target = ?1 || ':fix' AND v = -1) WHERE id = ?1`, topic);
}
// Replies go with the comment they answer.
async function erase(db, id) {
  const c = await one(db, 'SELECT topic FROM comments WHERE id = ?', id); if (!c) return false;
  for (const r of await all(db, 'SELECT id FROM comments WHERE parent = ?', id)) await erase(db, r.id);
  await run(db, 'DELETE FROM votes WHERE target = ?', id); await run(db, 'DELETE FROM reports WHERE target = ?', id); await run(db, 'DELETE FROM comments WHERE id = ?', id);
  await count(db, id, c.topic); return true;
}

async function board(db, on) {
  const topics = await all(db, 'SELECT * FROM topics ORDER BY created DESC, rowid DESC LIMIT 100');
  const comments = await all(db, `SELECT id, created, kind, body, topic, parent, votes FROM comments WHERE ${SHOWN} ORDER BY created DESC, rowid DESC LIMIT 300`);
  return json({ topics, comments: on.replies ? comments : comments.filter(c => !c.parent), replies: on.replies });
}

async function add(db, request, kinds, on) {
  const v = await readJson(request), body = typeof v.body === 'string' ? v.body.trim() : '';
  if (v.website) return json({ id: crypto.randomUUID(), token: crypto.randomUUID() }, 201); // a bot filled the hidden box
  if (!kinds.includes(v.kind)) throw fail(400, 'Choose what your comment is about');
  if (!body) throw fail(400, 'Write a comment first');
  if (body.length > MAX_BODY) throw fail(400, `Keep it under ${MAX_BODY} characters`);
  refuse(body);
  let topic = '', parent = '';
  if (v.parent) {
    if (!on.replies) throw fail(403, 'Replies are switched off');
    const p = isId(v.parent) && await one(db, `SELECT id, topic, parent FROM comments WHERE id = ? AND ${SHOWN}`, v.parent); if (!p) throw fail(404, 'That comment is no longer here');
    parent = p.parent || p.id; topic = p.topic; // replies stay one level deep
  } else if (v.topic) { if (!isId(v.topic) || !await one(db, 'SELECT id FROM topics WHERE id = ?', v.topic)) throw fail(404, 'That idea is no longer here'); topic = v.topic; }
  const about = v.about && typeof v.about === 'object' ? v.about : {}, level = LEVELS.includes(about.level) ? about.level : null;
  const signs = level && Array.isArray(about.signs) ? [...new Set(about.signs)].filter(s => typeof s === 'string' && /^[a-z-]{2,30}$/.test(s)).slice(0, 30) : [];
  const { n } = await one(db, "SELECT COUNT(*) AS n FROM comments WHERE status = 'pending'"); if (n >= MAX_PENDING) throw fail(503, 'Comments are full for now. Please try again another day.');
  const id = crypto.randomUUID(), token = crypto.randomUUID();
  await run(db, 'INSERT INTO comments (id, created, kind, body, level, signs, flags, token_hash, topic, parent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', id, day(), v.kind, body, level, JSON.stringify(signs), JSON.stringify(flags(body)), await sha(token), topic, parent);
  return json({ id, token }, 201);
}

async function vote(db, request) {
  const { target, voter, v, fix } = await readJson(request);
  if (!isId(target) || !isId(voter) || !(fix ? [1, 0, -1] : [1, 0]).includes(v)) throw fail(400, 'That vote is not valid');
  const t = await one(db, 'SELECT id, solution FROM topics WHERE id = ?', target), c = !t && await one(db, `SELECT topic FROM comments WHERE id = ? AND ${SHOWN}`, target);
  if (!t && !c || fix && !t?.solution) throw fail(404, 'That is no longer here');
  const key = fix ? target + ':fix' : target, who = await sha('vote:' + voter);
  if (v) await run(db, 'INSERT INTO votes (target, voter, v) VALUES (?, ?, ?) ON CONFLICT (target, voter) DO UPDATE SET v = excluded.v', key, who, v); else await run(db, 'DELETE FROM votes WHERE target = ? AND voter = ?', key, who);
  await count(db, target, t ? target : c.topic);
  return json(t ? await one(db, 'SELECT votes, yes, no FROM topics WHERE id = ?', target) : await one(db, 'SELECT votes FROM comments WHERE id = ?', target));
}

// What happened to the comments this phone sent. The secret given when a comment was sent proves whose it is.
async function mine(db, request, on) {
  const { list } = await readJson(request), out = [];
  for (const x of (Array.isArray(list) ? list : []).slice(0, 30)) {
    if (!isId(x?.id) || typeof x.token !== 'string') continue;
    const c = await one(db, "SELECT c.id, CASE WHEN c.status = 'public' AND c.parent != '' AND NOT EXISTS (SELECT 1 FROM comments p WHERE p.id = c.parent AND p.status = 'public') THEN 'paused' ELSE c.status END AS status, c.reason, c.topic, t.title, t.status AS stage, t.solution, t.note, (SELECT COUNT(*) FROM comments r WHERE r.parent = c.id AND r.status = 'public' AND c.status = 'public') AS replies FROM comments c LEFT JOIN topics t ON t.id = c.topic WHERE c.id = ? AND c.token_hash = ?", x.id, await sha(x.token));
    if (c && !on.replies) c.replies = 0;
    out.push(c || { id: x.id, status: 'gone' });
  }
  return json(out);
}

async function report(db, request) {
  const { target, token, why, body } = await readJson(request); if (!isId(target)) throw fail(404, 'That is no longer here');
  refuse(words(body, 500));
  const own = typeof token === 'string'; // someone asking for another look at their own hidden comment
  const c = own ? await one(db, 'SELECT id FROM comments WHERE id = ? AND token_hash = ?', target, await sha(token)) : await one(db, `SELECT id FROM comments WHERE id = ? AND ${SHOWN}`, target);
  if (!c) throw fail(404, 'That is no longer here');
  const { n } = await one(db, 'SELECT COUNT(*) AS n FROM reports'); if (n >= MAX_PENDING) throw fail(503, 'Please try again another day.');
  await run(db, 'INSERT INTO reports (id, created, target, why, body) VALUES (?, ?, ?, ?, ?)', crypto.randomUUID(), day(), target, own ? 'again' : WHY.includes(why) ? why : 'other', words(body, 500));
  return json({ ok: true }, 201);
}

// The visitor's side. Returns nothing when the address isn't one of these.
export async function visitor(request, env, path, { kinds, on }) {
  const db = env.DB, way = request.method + ' ' + path, own = path.match(/^\/api\/comments\/([0-9a-f-]{36})$/)?.[1];
  if (own && request.method === 'DELETE') {
    await limit(env.COMMENT_LIMIT, request); const { token } = await readJson(request);
    if (typeof token !== 'string' || !await one(db, 'SELECT id FROM comments WHERE id = ? AND token_hash = ?', own, await sha(token))) throw fail(404, 'That comment was not found');
    await erase(db, own); return json({ ok: true });
  }
  if (way === 'POST /api/mine') { await limit(env.VOTE_LIMIT, request); return mine(db, request, on); }
  if (!['GET /api/feedback', 'POST /api/comments', 'POST /api/vote', 'POST /api/report'].includes(way)) return;
  if (way === 'POST /api/report') { await limit(env.COMMENT_LIMIT, request); return report(db, request); }
  if (!on.comments) throw fail(503, 'Comments are switched off for now');
  if (way === 'GET /api/feedback') return board(db, on);
  if (way === 'POST /api/vote') { await limit(env.VOTE_LIMIT, request); return vote(db, request); }
  await limit(env.COMMENT_LIMIT, request); return add(db, request, kinds, on);
}

// Run once a day: hidden comments go after 30 days, unless the writer has asked for another look. Ones nobody checked go after 60.
export async function tidy(db) {
  const ago = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  for (const { id } of await all(db, "SELECT id FROM comments WHERE (status = 'hidden' AND moved < ? AND id NOT IN (SELECT target FROM reports WHERE why = 'again')) OR (status = 'pending' AND MAX(created, moved) < ?) LIMIT 200", ago(30), ago(60))) await erase(db, id);
}

// The moderator's side. The caller has already checked the key.
export async function moderator(request, env, path, extra) {
  const db = env.DB, m = path.match(/^\/api\/admin\/(comments|topics|reports)(?:\/([0-9a-f-]{36}))?$/); if (!m) throw fail(404, 'Not found');
  const [, what, id] = m, way = request.method;
  if (way === 'GET' && what === 'comments' && !id) {
    const comments = (await all(db, "SELECT id, created, kind, body, level, signs, flags, status, topic, parent, reason, votes FROM comments ORDER BY status = 'pending' DESC, created DESC, rowid DESC LIMIT 1000")).map(r => ({ ...r, signs: JSON.parse(r.signs), flags: JSON.parse(r.flags) }));
    return json({ comments, topics: await all(db, 'SELECT * FROM topics ORDER BY created DESC, rowid DESC LIMIT 200'), reports: await all(db, 'SELECT * FROM reports ORDER BY created LIMIT 500'), ...extra(comments) });
  }
  if (what === 'reports' && id && way === 'DELETE') { await run(db, 'DELETE FROM reports WHERE id = ?', id); return json({ ok: true }); }
  if (what === 'comments' && id && way === 'DELETE') { await erase(db, id); return json({ ok: true }); }
  if (what === 'comments' && id && way === 'PATCH') {
    const v = await readJson(request), c = await one(db, 'SELECT * FROM comments WHERE id = ?', id); if (!c) throw fail(404, 'That comment was not found');
    const status = v.status ?? c.status, topic = v.topic ?? c.topic;
    if (!['public', 'hidden', 'pending'].includes(status)) throw fail(400, 'Status must be public or hidden');
    if (topic && (!isId(topic) || !await one(db, 'SELECT id FROM topics WHERE id = ?', topic))) throw fail(404, 'That group was not found');
    await run(db, 'UPDATE comments SET status = ?, topic = ?, reason = ?, moved = ? WHERE id = ?', status, topic, status === 'hidden' ? words(v.reason ?? c.reason, 300) : '', status === c.status ? c.moved : day(), id);
    if (topic !== c.topic) await run(db, 'UPDATE comments SET topic = ? WHERE parent = ?', topic, id); // its replies move with it
    await count(db, id, c.topic); if (topic !== c.topic) await count(db, id, topic);
    return json({ ok: true });
  }
  if (what === 'topics' && !id && way === 'POST') {
    const v = await readJson(request), title = words(v.title, 100); if (!title) throw fail(400, 'Give the group a title');
    const t = crypto.randomUUID(); await run(db, 'INSERT INTO topics (id, created, title, body) VALUES (?, ?, ?, ?)', t, day(), title, words(v.body, 1000));
    for (const c of (Array.isArray(v.ids) ? v.ids : []).slice(0, 50)) if (isId(c)) await run(db, 'UPDATE comments SET topic = ?1 WHERE id = ?2 OR parent = ?2', t, c);
    await count(db, '', t); return json({ id: t }, 201);
  }
  if (what === 'topics' && id && way === 'PATCH') {
    const v = await readJson(request), t = await one(db, 'SELECT * FROM topics WHERE id = ?', id); if (!t) throw fail(404, 'That group was not found');
    const title = 'title' in v ? words(v.title, 100) : t.title, solution = 'solution' in v ? words(v.solution, 1000) : t.solution, status = v.status ?? t.status, note = 'note' in v ? words(v.note, 500) : t.note;
    if (!title) throw fail(400, 'Give the group a title'); if (!TOPIC.includes(status)) throw fail(400, 'That stage is not valid'); if (status === 'proposed' && !solution) throw fail(400, 'Write the proposed solution first');
    if (['done', 'no'].includes(status) && !note) throw fail(400, status === 'done' ? 'Say what was delivered' : 'Say why it isn’t planned');
    if (solution !== t.solution) await run(db, "DELETE FROM votes WHERE target = ? || ':fix'", id); // those votes were about the old wording
    await run(db, 'UPDATE topics SET title = ?, body = ?, solution = ?, status = ?, note = ? WHERE id = ?', title, 'body' in v ? words(v.body, 1000) : t.body, solution, status, note, id);
    await count(db, '', id); return json({ ok: true });
  }
  if (what === 'topics' && id && way === 'DELETE') {
    await run(db, "UPDATE comments SET topic = '' WHERE topic = ?", id); await run(db, "DELETE FROM votes WHERE target IN (?1, ?1 || ':fix')", id); await run(db, 'DELETE FROM topics WHERE id = ?', id); return json({ ok: true });
  }
  throw fail(405, 'Not supported');
}
