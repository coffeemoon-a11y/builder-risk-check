// The moderator's page, made for a phone. The key is kept only while the page is open, and forgotten after 15 minutes away.
{
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const STAGE = { listening: 'Gathering views', proposed: 'Solution proposed', doing: 'Being worked on', done: 'Delivered', no: 'Not planned' };
const KIND = { helpful: 'Seemed right', 'too-worried': 'Seemed too worried', 'too-calm': 'Missed a real problem', idea: 'Idea', problem: 'Problem', reply: 'Reply' }, WHY = { illegal: 'It may be illegal', names: 'It names someone', abuse: 'It’s abusive', other: 'Something else', again: 'The writer asks for another look' };
let key = '', data = null, tab = 'wait', picked = new Set(), away = 0;
async function call(path, method = 'GET', body) {
  const r = await fetch('/api/admin/' + path, { method, headers: { Authorization: 'Bearer ' + key, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(j.error || 'That did not work. Try again.'); return j;
}
function sheet(name, html) { $('sheet-title').textContent = name; $('sheet-body').innerHTML = html; if (!$('sheet').open) $('sheet').showModal(); }
$('close-sheet').addEventListener('click', () => $('sheet').close());
const load = async () => { data = await call('comments'); draw(); };
const act = async (f, done) => { try { await f(); await load(); if ($('sheet').open) $('sheet').close(); $('msg').textContent = done; if (!document.activeElement?.getClientRects().length || document.activeElement === document.body) $('top').focus({ preventScroll: true }); } catch (x) { ($('sheet').open && $('sheet-msg') || $('msg')).textContent = x.message; } };

const name = id => data.topics.find(t => t.id === id)?.title;
function card(c) {
  const p = data.comments.find(x => x.id === c.parent), rep = data.reports.filter(r => r.target === c.id);
  return `<li class="card idea" data-id="${esc(c.id)}"><p class="fine">${esc(KIND[c.kind])}, ${esc(c.created)}${c.votes ? `, ${c.votes} ${c.votes === 1 ? 'vote' : 'votes'}` : ''}${c.level ? `, result was ${esc(c.level)}` : ''}${c.topic ? `. In “${esc(name(c.topic))}”` : ''}</p>${p ? `<p class="fine">Replying to: ${esc(p.body.slice(0, 120))}</p>` : ''}
    ${c.parent && p?.status !== 'public' ? '<p class="fine">Nobody can see this reply, because the comment it answers isn’t shown.</p>' : ''}
    ${rep.map(r => `<p class="warn"><b>${WHY[r.why]}.</b> ${esc(r.body)} <button type="button" class="link" data-act="dealt" data-report="${esc(r.id)}">Mark as dealt with</button></p>`).join('')}
    ${c.flags.length ? `<p class="warn"><b>Look closely:</b> ${esc(c.flags.join(', '))}</p>` : ''}<div class="pick">${c.parent ? '' : `<input type="checkbox" aria-label="Pick this comment to group" data-pick ${picked.has(c.id) ? 'checked' : ''}>`}<p class="said">${esc(c.body)}</p></div>${c.status === 'hidden' && c.reason ? `<p class="fine">You told them: ${esc(c.reason)}</p>` : ''}
    <div class="two">${c.status === 'public' ? '' : '<button type="button" class="btn" data-act="approve">Approve</button>'}${c.status === 'hidden' ? '' : '<button type="button" class="btn quiet" data-act="hide">Don’t show</button>'}</div><div class="acts">${c.topic && !c.parent ? '<button type="button" class="link" data-act="out">Take out of its group</button>' : ''}<button type="button" class="link quietly" data-act="delete">Delete for good</button></div></li>`;
}
const topic = t => `<li class="card idea" data-id="${esc(t.id)}"><h3>${esc(t.title)}</h3><p class="state t-${t.status}">${STAGE[t.status]}</p><p class="fine">${t.votes} ${t.votes === 1 ? 'vote' : 'votes'}, ${data.comments.filter(c => c.topic === t.id).length} comments${t.solution ? `. Good fix ${t.yes}, not quite ${t.no}` : ''}</p>${t.solution ? `<p class="said">${esc(t.solution)}</p>` : ''}<div class="two"><button type="button" class="btn" data-act="topic">Update</button><button type="button" class="btn quiet" data-act="read">Read comments</button></div></li>`;
function draw() {
  const told = new Set(data.reports.map(r => r.target)), of = { wait: data.comments.filter(c => c.status === 'pending'), told: data.comments.filter(c => told.has(c.id)), shown: data.comments.filter(c => c.status === 'public'), hidden: data.comments.filter(c => c.status === 'hidden') }, inside = tab.startsWith('in:') && data.comments.filter(c => c.topic === tab.slice(3));
  const tabs = [['wait', 'Waiting', of.wait.length], ['told', 'Reported', of.told.length], ['groups', 'Groups', data.topics.length], ['shown', 'Shown', of.shown.length], ['hidden', 'Not shown', of.hidden.length]];
  $('top').textContent = of.told.length ? `${of.told.length} reported` : of.wait.length ? `${of.wait.length} waiting for you` : 'All checked'; $('sub').textContent = of.told.length ? 'Look at these first.' : 'Tick similar comments to group them.';
  const list = inside || of[tab];
  $('work').innerHTML = `<div class="queue">${tabs.map(([k, t, n]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${t} (${n})</button>`).join('')}</div>${inside ? `<h2>${esc(name(tab.slice(3)))}</h2>` : ''}${tab === 'groups' ? `<button type="button" class="btn quiet" data-act="empty">Start a new group</button><ul class="rows">${data.topics.map(topic).join('')}</ul>` : `${list.length ? `<ul class="rows">${list.map(card).join('')}</ul>` : '<p>Nothing here.</p>'}`}
    ${data.suggestions.length ? `<h2>Suggested rule changes</h2><p>From approved comments on the payment check. No rule changes by itself.</p><ul class="plain">${data.suggestions.map(s => `<li>${s.urgent ? '<b>Read first.</b> ' : ''}${esc(s.text)}</li>`).join('')}</ul>` : ''}`;
  picked = new Set([...picked].filter(id => data.comments.some(c => c.id === id))); $('dock').hidden = !picked.size; $('group').textContent = `Group ${picked.size} ${picked.size === 1 ? 'comment' : 'comments'}`;
}
const under = c => data.comments.filter(r => r.parent === c.id).length;
const field = (id, label, v, max, note = '') => `<label class="lab">${label}<textarea id="${id}" maxlength="${max}">${esc(v)}</textarea></label>${note ? `<p class="fine">${note}</p>` : ''}`, end = '<p class="msg" id="sheet-msg" role="alert"></p>';
function groupSheet(ids) {
  sheet(ids.length ? 'Group comments' : 'New group', `${ids.length && data.topics.length ? `<label class="lab">Add to<select id="g-into"><option value="">A new group</option>${data.topics.map(t => `<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('')}</select></label>` : ''}<div id="g-new"><label class="lab">Title<input id="g-title" maxlength="100" placeholder="Add photos to a choice"></label>${field('g-body', 'What people are saying', '', 1000, 'Everyone can see the title and this summary.')}</div>${end}<button type="button" class="btn" id="g-go">Save</button>`);
  $('g-into')?.addEventListener('change', e => { $('g-new').hidden = !!e.target.value; });
  $('g-go').addEventListener('click', () => act(async () => { const into = $('g-into')?.value; if (into) for (const id of ids) await call('comments/' + id, 'PATCH', { topic: into }); else await call('topics', 'POST', { title: $('g-title').value, body: $('g-body').value, ids }); picked.clear(); tab = 'groups'; }, 'Grouped.'));
}
function topicSheet(t) {
  sheet('Update this group', `<label class="lab">Title<input id="t-title" maxlength="100" value="${esc(t.title)}"></label>${field('t-body', 'What people are saying', t.body, 1000)}${field('t-solution', 'Your proposed solution', t.solution, 1000, 'People can vote “Good fix” or “Not quite”, and comment. Changing the words starts those votes again.')}
    <label class="lab gap-top">Where it stands<select id="t-status">${Object.entries(STAGE).map(([k, s]) => `<option value="${k}"${k === t.status ? ' selected' : ''}>${s}</option>`).join('')}</select></label>${field('t-note', 'Message to everyone who raised it', t.note, 500, 'They see it when they next open the app.')}${end}<button type="button" class="btn" id="t-go">Save</button><button type="button" class="link" id="t-del">Remove this group and keep its comments</button>`);
  $('t-go').addEventListener('click', () => act(() => call('topics/' + t.id, 'PATCH', { title: $('t-title').value, body: $('t-body').value, solution: $('t-solution').value, status: $('t-status').value, note: $('t-note').value }), 'Saved.'));
  $('t-del').addEventListener('click', () => act(() => call('topics/' + t.id, 'DELETE'), 'Group removed.'));
}
$('work').addEventListener('change', e => { if (!('pick' in e.target.dataset)) return; const id = e.target.closest('[data-id]').dataset.id; e.target.checked ? picked.add(id) : picked.delete(id); $('dock').hidden = !picked.size; $('group').textContent = `Group ${picked.size} ${picked.size === 1 ? 'comment' : 'comments'}`; });
$('group').addEventListener('click', () => groupSheet([...picked]));
$('work').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.tab) { tab = b.dataset.tab; $('msg').textContent = ''; draw(); return $('work').querySelector('[data-tab][aria-pressed=true]')?.focus(); }
  const id = b.closest('[data-id]')?.dataset.id, c = data.comments.find(x => x.id === id), t = data.topics.find(x => x.id === id);
  ({ approve: () => act(() => call('comments/' + id, 'PATCH', { status: 'public' }), 'Approved.'), out: () => act(() => call('comments/' + id, 'PATCH', { topic: '' }), 'Taken out.'), dealt: () => act(() => call('reports/' + b.dataset.report, 'DELETE'), 'Marked as dealt with.'),
    hide: () => { sheet('Don’t show this', `${under(c) ? '<p>Its replies will be hidden with it. They come back if you approve it again.</p>' : ''}${field('why', 'Tell the writer why', c.reason, 300, 'Only they see this.')}<div class="chips gap-top">${['It names a person or business. Please send it again without the name.', 'It isn’t about this app.', 'It breaks the rules of the board.'].map(x => `<button type="button" class="btn quiet" data-why="${esc(x)}">${esc(x)}</button>`).join('')}</div>${end}<button type="button" class="btn" id="hide-go">Don’t show it</button>`); $('sheet-body').querySelector('.chips').addEventListener('click', x => { if (x.target.dataset.why) $('why').value = x.target.dataset.why; }); $('hide-go').addEventListener('click', () => act(() => call('comments/' + id, 'PATCH', { status: 'hidden', reason: $('why').value }), 'Hidden.')); },
    delete: () => { sheet('Delete for good?', `<p class="said">${esc(c.body)}</p><p>This can’t be undone, and the writer won’t be told why. “Don’t show” is usually better.</p>${under(c) ? `<p><b>${under(c) === 1 ? 'The reply to it goes too.' : `Its ${under(c)} replies go too.`}</b></p>` : ''}${end}<button type="button" class="btn" id="del-go">Delete it</button>`); $('del-go').addEventListener('click', () => act(() => call('comments/' + id, 'DELETE'), 'Deleted.')); },
    empty: () => groupSheet([]), topic: () => topicSheet(t), read: () => { tab = 'in:' + id; draw(); } })[b.dataset.act]?.();
});
function lock() { key = ''; data = null; picked.clear(); $('work').innerHTML = ''; $('login').hidden = false; $('lock').hidden = true; $('dock').hidden = true; if ($('sheet').open) $('sheet').close(); $('top').textContent = 'Unlock the board'; $('msg').textContent = ''; }
$('lock').addEventListener('click', lock);
document.addEventListener('visibilitychange', () => { if (document.hidden) away = Date.now(); else if (key && Date.now() - away > 15 * 60e3) lock(); });
$('login').addEventListener('submit', async e => { e.preventDefault(); key = $('key').value.trim(); $('msg').textContent = ''; try { await load(); $('key').value = ''; $('login').hidden = true; $('lock').hidden = false; $('top').focus({ preventScroll: true }); } catch (x) { key = ''; $('msg').textContent = x.message; } });
}
