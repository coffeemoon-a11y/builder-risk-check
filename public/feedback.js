// The board that visitors see.
{
const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const STAGE = { listening: 'Gathering views', proposed: 'Solution proposed', doing: 'Being worked on', done: 'Delivered', no: 'Not planned' };
let data = { topics: [], comments: [], replies: true }, open = new Set();
const say = t => { $('toast-text').textContent = t; $('live').textContent = ''; setTimeout(() => { $('live').textContent = t; }, 100); $('toast').hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { $('toast').hidden = true; }, 6000); };
function sheet(name, html) { $('sheet-title').textContent = name; $('sheet-body').innerHTML = html; if (!$('sheet').open) $('sheet').showModal(); }
$('close-sheet').addEventListener('click', () => $('sheet').close()); $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').close(); });

const voteBtn = (id, n, label) => { const on = !!Mine.voted()[id]; return `<button type="button" class="vote" data-vote="${esc(id)}" aria-pressed="${on}" aria-label="${esc(label)}, ${n} ${n === 1 ? 'vote' : 'votes'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 14 6-6 6 6"/></svg><b>${n}</b></button>`; };
const comment = c => { const replies = data.comments.filter(r => r.parent === c.id).reverse();
  return `<li class="said-by"><p class="said">${esc(c.body)}</p><div class="acts">${c.parent ? '' : voteBtn(c.id, c.votes, 'I agree')}${data.replies && !c.parent ? `<button type="button" class="link" data-reply="${esc(c.id)}">Reply</button>` : ''}<button type="button" class="link quietly" data-report="${esc(c.id)}">Report</button></div>${replies.length ? `<ul class="under">${replies.map(comment).join('')}</ul>` : ''}</li>`; };
function topic(t) {
  const here = data.comments.filter(c => c.topic === t.id), top = here.filter(c => !c.parent), mine = Mine.voted()[t.id + ':fix'], live = t.solution && ['proposed', 'doing'].includes(t.status);
  return `<li class="card idea" data-topic="${esc(t.id)}"><div class="idea-top">${voteBtn(t.id, t.votes, 'I want this too: ' + t.title)}<div><h3>${esc(t.title)}</h3><p class="state t-${t.status}">${STAGE[t.status]}</p></div></div>${t.body ? `<p class="said">${esc(t.body)}</p>` : ''}
    ${t.solution ? `<div class="heard"><b>${t.status === 'proposed' ? 'What we’re thinking of doing' : 'The plan'}</b><p class="said">${esc(t.solution)}</p>${live ? `<div class="two"><button type="button" class="btn${mine === 1 ? '' : ' quiet'}" data-fix="1" aria-pressed="${mine === 1}">Good fix (${t.yes})</button><button type="button" class="btn${mine === -1 ? '' : ' quiet'}" data-fix="-1" aria-pressed="${mine === -1}">Not quite (${t.no})</button></div>` : ''}</div>` : ''}
    ${t.note ? `<p><b>${t.status === 'done' ? 'Delivered:' : t.status === 'no' ? 'Why not:' : 'Update:'}</b> ${esc(t.note)}</p>` : ''}
    ${here.length ? `<details class="fold" ${open.has(t.id) ? 'open' : ''}><summary><span><b>${here.length} ${here.length === 1 ? 'comment' : 'comments'}</b></span></summary><ul class="plain">${top.map(comment).join('')}</ul></details>` : ''}
    <button type="button" class="link" data-about="${esc(t.id)}">Comment on this</button></li>`;
}
function draw() {
  const rank = { proposed: 0, doing: 1, listening: 2, done: 3, no: 4 }, live = data.topics.filter(t => !['done', 'no'].includes(t.status)).sort((a, b) => rank[a.status] - rank[b.status] || b.votes - a.votes), past = data.topics.filter(t => ['done', 'no'].includes(t.status)).sort((a, b) => rank[a.status] - rank[b.status]);
  const loose = data.comments.filter(c => !c.topic && !c.parent).sort((a, b) => b.votes - a.votes);
  $('ideas').innerHTML = (live.length ? `<h2>Ideas</h2><ul class="rows">${live.map(topic).join('')}</ul>` : '') + (loose.length ? `<h2>Other comments</h2><ul class="plain">${loose.map(comment).join('')}</ul>` : '') + (past.length ? `<h2>Finished</h2><ul class="rows">${past.map(topic).join('')}</ul>` : '') || '<p>No comments yet. Yours could be the first.</p>';
}
const news = { pending: () => 'Waiting to be checked', public: x => !x.topic ? 'On the board' : x.stage === 'done' ? `Delivered: ${x.note}` : x.stage === 'no' ? `Not planned: ${x.note}` : x.stage === 'doing' ? 'It’s being worked on' : x.stage === 'proposed' ? `We’ve proposed a solution: ${x.solution}` : 'We’re gathering views on this', hidden: x => 'Not shown. ' + (x.reason || 'It didn’t fit the rules of the board.'), paused: () => 'Not shown, because the comment it answers was taken down. It comes back if that comment does.', gone: x => 'No longer on the board.' + (x.kind === 'reply' ? ' A reply goes when the comment it answers is deleted.' : '') };
async function yours() {
  const list = await Mine.news();
  $('yours').innerHTML = list.length ? `<h2>Your comments</h2><ul class="rows">${list.map(x => `<li class="card idea"><p class="said">${esc(x.body)}</p><p class="state t-${x.status === 'public' ? x.stage || 'listening' : 'no'}">${x.status === 'public' && x.topic ? esc(STAGE[x.stage]) : { pending: 'Waiting', public: 'Shown', hidden: 'Not shown', paused: 'Not shown', gone: 'Removed' }[x.status]}</p>${x.isNew ? ' <span class="new">New</span>' : ''}<p>${esc(news[x.status](x))}</p>${x.topic && x.status === 'public' ? `<p class="fine">Part of “${esc(x.title)}”${x.replies ? `, ${x.replies} ${x.replies === 1 ? 'reply' : 'replies'}` : ''}</p>` : x.replies ? `<p class="fine">${x.replies} ${x.replies === 1 ? 'reply' : 'replies'}</p>` : ''}<div class="acts">${x.status === 'hidden' ? `<button type="button" class="link" data-again="${esc(x.id)}">Ask for another look</button>` : ''}<button type="button" class="link quietly" data-drop="${esc(x.id)}" data-replies="${Number(x.replies) || 0}">${x.status === 'gone' ? 'Clear' : 'Delete'}</button></div></li>`).join('')}</ul>` : '';
  Mine.seen(list);
}
async function refresh() { try { data = await Mine.call('/api/feedback'); draw(); } catch (x) { $('ideas').innerHTML = `<p>${esc(navigator.onLine === false ? 'You’re offline. The board needs a connection.' : x.message)}</p>`; } await yours().catch(() => {}); }

async function send(v) { const c = await Mine.call('/api/comments', 'POST', v); Mine.add(c.id, { kind: v.kind, body: v.body, token: c.token }); await yours().catch(() => {}); }
$('new').addEventListener('submit', async e => {
  e.preventDefault(); const body = $('body').value.trim(); if (!body) { $('msg').textContent = 'Write a comment first.'; return; }
  $('post').disabled = true; $('msg').textContent = 'Sending…';
  try { await send({ kind: e.target.elements.kind.value, body, website: $('website').value }); $('body').value = ''; $('msg').textContent = 'Thank you. It will appear once it has been checked. Come back here to see what happens to it.'; } catch (x) { $('msg').textContent = x.message; } finally { $('post').disabled = false; }
});
function ask(name, note, button, go, need = true) {
  sheet(name, `${note}<label class="lab">${need ? 'Your comment' : 'Anything to add?'}<textarea id="ask-body" maxlength="${need ? 1000 : 500}"></textarea></label><p class="msg" id="ask-msg" role="alert"></p><button type="button" class="btn" id="ask-go">${button}</button>`);
  $('ask-go').addEventListener('click', async () => { const t = $('ask-body').value.trim(); if (need && !t) { $('ask-msg').textContent = 'Write something first.'; return; } $('ask-go').disabled = true; try { await go(t); $('sheet').close(); } catch (x) { $('ask-msg').textContent = x.message; $('ask-go').disabled = false; } });
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, rule = '<p class="fine">It will appear once it has been checked. Please don’t name a builder, a company or a person.</p>';
  try {
    if (d.vote) { b.disabled = true; const r = await Mine.vote(d.vote, Mine.voted()[d.vote] ? 0 : 1), x = data.topics.find(t => t.id === d.vote) || data.comments.find(c => c.id === d.vote); Object.assign(x, r); draw(); document.querySelector(`[data-vote="${d.vote}"]`)?.focus(); }
    if (d.fix) { b.disabled = true; const id = b.closest('[data-topic]').dataset.topic, v = Number(d.fix), r = await Mine.vote(id, Mine.voted()[id + ':fix'] === v ? 0 : v, true); Object.assign(data.topics.find(t => t.id === id), r); draw(); document.querySelector(`[data-topic="${id}"] [data-fix="${v}"]`)?.focus(); }
    if (d.reply) ask('Reply', rule, 'Send reply', async body => { await send({ kind: 'reply', parent: d.reply, body }); say('Thank you. Your reply will appear once it has been checked.'); });
    if (d.about) ask('Comment on this', rule, 'Send comment', async body => { await send({ kind: 'idea', topic: d.about, body }); say('Thank you. It will appear once it has been checked.'); });
    if (d.report) ask('Report this comment', '<fieldset class="ask"><legend>What’s wrong?</legend><div class="chips"><label><input type="radio" name="why" value="illegal"><span>It may be illegal</span></label><label><input type="radio" name="why" value="names"><span>It names someone</span></label><label><input type="radio" name="why" value="abuse"><span>It’s abusive</span></label><label><input type="radio" name="why" value="other" checked><span>Something else</span></label></div></fieldset>', 'Send report', async body => { await Mine.call('/api/report', 'POST', { target: d.report, why: document.querySelector('[name=why]:checked').value, body }); say('Thank you. A person will look at it.'); }, false);
    if (d.again) ask('Ask for another look', '<p>Tell us why it should be shown.</p>', 'Send', async body => { await Mine.call('/api/report', 'POST', { target: d.again, token: Mine.all()[d.again].token, body }); say('Thank you. A person will look at it again.'); }, false);
    if (d.drop && b.closest('#yours') && Number(d.replies)) { sheet('Delete your comment?', `<p>${d.replies === '1' ? 'The reply to it will be deleted too.' : `The ${esc(d.replies)} replies to it will be deleted too.`} This can’t be undone.</p><button type="button" class="btn" data-drop="${esc(d.drop)}">Delete it</button>`); return; }
    if (d.drop) { b.disabled = true; await Mine.call('/api/comments/' + d.drop, 'DELETE', { token: Mine.all()[d.drop].token }).catch(x => { if (!/not found/.test(x.message)) throw x; }); Mine.drop(d.drop); if ($('sheet').open) $('sheet').close(); say('Your comment was deleted.'); await refresh(); if (document.activeElement === document.body) document.querySelector('h1').focus({ preventScroll: true }); }
  } catch (x) { b.disabled = false; say(x.message); }
});
document.addEventListener('toggle', e => { const id = e.target.closest?.('[data-topic]')?.dataset.topic; if (id) e.target.open ? open.add(id) : open.delete(id); }, true);
refresh();
}
