// The two sides of the work plan: the homeowner's own plan, and the page a builder sees from a link.
{
const { CHOICES, ROOMS, SOURCES, svg } = Pictures, KEY = 'work-plan-1', MY_ANSWERS = 'work-plan-answers-';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const PREVIEW = !!window.PLAN_PREVIEW; // the private preview can't use links, so both sides show on one phone

const WHEN = { first: ['Settle first', 'Before pipes and cables go in. Changes cost more after plastering.'], fit: ['Settle next', 'Before things are ordered and fitted.'] };
const COST = { noprice: 'Waiting for a price', decide: 'Needs your decision', yes: 'You said yes', no: 'You said no', ask: 'You asked a question', within: 'Within the limit you agreed' };
const NOW = { first: 'Not started, or walls still open', fit: 'Plastering, or just finished it', late: 'Fitting and finishing' };
const STATES = { open: 'Not decided', waiting: 'Waiting for builder', agreed: 'Agreed', cost: 'Costs extra', other: 'Builder suggests a change', talk: 'Talk it over', changed: 'Changed since builder answered' };
const ANSWERS = { ok: 'Yes, that’s included', cost: 'Yes, but it costs extra', other: 'I’d suggest something else', talk: 'We need to talk' };

let plan = null, builder = null, undo = null, sent = null, news = new Set(); // builder = { plan, r } when the page was opened from a homeowner's link
const title = i => i.c ? CHOICES[i.c].t : i.t;
const wants = i => i.c ? (i.o === 'ask' ? 'Builder to suggest' : i.o === 'own' ? (builder ? 'Like the homeowner’s picture' : 'Like my picture') : i.o ? CHOICES[i.c].o[i.o] : 'Not decided yet') : i.n || (i.ph ? 'Like the picture' : 'No details yet');
const look = i => i.ph && (i.o === 'own' || !i.c) ? photo(i.ph, 'The homeowner’s own picture', 'pic shot') : svg(i.c, i.o);
const late = (i, p) => ({ first: 0, fit: 1, late: 2 }[p.now]) > ({ first: 0, fit: 1 }[i.by]);
const date = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const stamp = p => p.items.map(i => i.id + Share.mark(i) + (i.r?.yes ? 'y' : '')).join() + p.name + p.quote + p.costs.map(x => x.id + x.p + x.cap + x.s + x.m + x.a).join();
const save = () => { if (!store(KEY, { plan, sent })) toast('This browser isn’t saving your plan. Turn off private browsing.'); };
const item = id => plan?.items.find(i => i.id === id);
const chips = (name, options, value) => `<div class="chips">${Object.entries(options).map(([k, t]) => `<label><input type="radio" name="${name}" value="${esc(k)}"${k === value ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
const links = list => list.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(', ');

function toast(text, back) { $('toast-text').textContent = text; $('undo').hidden = !back; undo = back || null; $('toast').hidden = false; clearTimeout(toast.t);
  // Screen readers hear it from a line that is always on the page. It waits while someone is on the Undo button.
  $('live').textContent = ''; setTimeout(() => { $('live').textContent = text + (back ? ' There’s an Undo button at the end of the page.' : ''); }, 100);
  const away = () => { if ($('toast').contains(document.activeElement)) toast.t = setTimeout(away, 3000); else $('toast').hidden = true; }; toast.t = setTimeout(away, back ? 20000 : 7000); }
$('undo').addEventListener('click', () => { $('toast').hidden = true; undo?.(); keepPlace('', true); });
function sheet(name, html) { $('sheet-title').textContent = name; $('sheet-body').innerHTML = html; if (!$('sheet').open) $('sheet').showModal(); }
$('close-sheet').addEventListener('click', () => $('sheet').close());
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').close(); });

// ---- Drawing the pages ----
// Drawing a page again removes whatever had the focus. Put it back on the same card, or on the page's heading.
const placeOf = e => e && $('page').contains(e) ? (['data-cost', 'data-id', 'data-might', 'data-found'].map(a => { const c = e.closest(`[${a}]`); return c && `[${a}="${c.getAttribute(a)}"]`; }).find(Boolean) || 'h1') : '';
function keepPlace(where, must) {
  if (!where && !must || document.activeElement !== document.body && document.activeElement?.getClientRects().length) return;
  const box = where && $('page').querySelector(where), to = box && (box.matches('button,h1') ? box : box.querySelector('h3')) || $('page').querySelector('h1'); if (!to) return;
  if (!to.matches('button')) to.tabIndex = -1; to.focus({ preventScroll: true });
}
function page(html, { back = '', bar = plan?.name || 'Work plan', dock = '' } = {}) {
  const place = placeOf(document.activeElement); $('page').innerHTML = html; keepPlace(place);
  document.title = [$('page').querySelector('h1')?.textContent, bar].filter((t, n, l) => t && l.indexOf(t) === n).join(', '); $('back').hidden = !back; $('back').dataset.to = back; $('bar-name').textContent = bar;
  $('dock').innerHTML = dock; $('dock').hidden = !dock;
}
const good = kind => {
  const list = Finished.checklist(kind, 'ew'); if (!list) return '';
  return `<details class="fold"><summary><span><b>What finished looks like</b><small>${esc(list.label)}</small></span></summary><ul class="dots">${list.look.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="fine">From ${links(list.sources)}. A fair guide, unless you both agree something different.</p></details>`;
};

function start() {
  page(`<section class="hello"><h1 tabindex="-1">No surprises, for you or your builder</h1>
    <p>Agree how the work will look, and what happens if something hidden turns up, before it’s too late to change. You both see the same plan.</p>
    <div class="trio" aria-hidden="true">${svg('pattern', 'herring')}${svg('toilet', 'hung')}${svg('lights', 'pendant')}</div>
    <form id="new" autocomplete="off">
      <label class="lab">What’s the job?<input id="new-name" maxlength="60" placeholder="New bathroom"></label>
      <label class="lab">What was the quote? You can leave this empty<input id="new-quote" inputmode="decimal" placeholder="£"></label>
      <fieldset class="ask"><legend>What’s being worked on?</legend><div class="chips">${[...ROOMS, 'Something else'].map(r => `<label><input type="checkbox" name="room" value="${r}"><span>${r}</span></label>`).join('')}</div></fieldset>
      <fieldset class="ask"><legend>How far has the work got?</legend>${chips('now', NOW, 'first')}</fieldset>
      <p class="msg" id="new-msg" role="alert"></p><button class="btn">Start the plan</button></form>
    <button type="button" class="link" data-do="example">See a made-up example</button>
    <p class="fine">No account needed. Your plan stays on this device until you send it.${PREVIEW ? ' In this private preview, sending shows you the builder’s side on the same phone.' : ''}</p>
    <a class="aside" href="${PREVIEW ? esc(window.PLAN_PREVIEW) : '/check'}"><b>About to pay your builder?</b> Check the payment against the work done. This part is private to you.</a></section>`);
  $('new').addEventListener('submit', e => {
    e.preventDefault();
    const rooms = [...e.target.querySelectorAll('[name=room]:checked')].map(x => x.value);
    if (!rooms.length) { $('new-msg').textContent = 'Choose at least one.'; return; }
    plan = { v: 1, id: Share.newId(), ver: 0, name: $('new-name').value.trim() || 'My work plan', now: e.target.elements.now.value, items: [], quote: Costs.money($('new-quote').value), costs: [] };
    for (const room of rooms) for (const [c, x] of Object.entries(CHOICES)) if (x.rooms.includes(room)) plan.items.push({ id: Share.newId(6), room, c, t: '', o: '', n: '', by: x.by });
    for (const area of new Set([...rooms.map(r => /roof/i.test(r) ? 'Roof' : r), 'Any'])) for (const [w, per] of Costs.MIGHT[area] || []) plan.costs.push({ id: Share.newId(6), k: 'might', w, per, p: '', n: '', s: '', a: '', m: '', cap: 0 });
    sent = null; save(); go(rooms.every(r => /roof|else/i.test(r)) ? 'costs' : 'list'); // on a roof, what might be hidden matters most
  });
}

const isNew = (set, id) => set.has(id) ? '<span class="new">New</span>' : '';
const row = i => { const s = Share.state(i); return `<li><a class="row-card" href="#item-${esc(i.id)}">${look(i)}<span class="mid"><small>${esc(i.room)}</small><b>${esc(title(i))} ${isNew(news, i.id)}</b><span class="want">${esc(wants(i))}${i.ph && i.c && i.o !== 'own' ? ', with my picture' : ''}</span><span class="state s-${s}">${STATES[s]}${i.r?.p && ['cost', 'agreed'].includes(s) ? ', ' + Costs.pounds(i.r.p) : ''}</span>${i.r?.d ? `<small>Builder needs this by ${date(i.r.d)}</small>` : ''}${s !== 'agreed' && late(i, plan) ? '<small class="over">May be late to change. Ask before you decide.</small>' : ''}</span></a></li>`; };
const tabs = at => { const w = Share.sums(plan), n = Object.values(w.at).filter(s => s === 'decide').length; return `<nav class="switch" aria-label="Plan"><a href="#list"${at === 'list' ? ' aria-current="page"' : ''}>How it looks</a><a href="#costs"${at === 'costs' ? ' aria-current="page"' : ''}>Extra costs${n ? ` (${n})` : ''}</a></nav>`; };
const dock = () => `<button type="button" class="btn" data-do="send">${sent && sent !== stamp(plan) ? 'Send the changes' : 'Send to my builder'}</button>`;
const order = { cost: 0, other: 0, talk: 0, open: 1, changed: 2, waiting: 3, agreed: 4 };
function list() {
  const at = i => Share.state(i), n = s => plan.items.filter(i => s.includes(at(i))).length, need = n(['cost', 'other', 'talk']), open = n(['open']), ok = n(['agreed']);
  const lead = !plan.items.length ? 'Add something to agree' : need ? `${need} ${need === 1 ? 'answer needs' : 'answers need'} a decision from you` : open ? `${open} still to decide` : ok === plan.items.length ? 'Everything is agreed' : `${plan.items.length - ok} waiting for your builder`;
  const group = by => { const all = plan.items.filter(i => i.by === by).sort((a, b) => order[at(a)] - order[at(b)] || (a.r?.d || '9').localeCompare(b.r?.d || '9')); return all.length ? `<h2>${WHEN[by][0]}</h2><p>${WHEN[by][1]}</p><ul class="rows">${all.map(row).join('')}</ul>` : ''; };
  page(`<div class="head"><h1 tabindex="-1">${lead}</h1><p>${ok} of ${plan.items.length} agreed</p><progress max="${plan.items.length || 1}" value="${ok}" aria-label="Agreed"></progress>${tabs('list')}</div>
    <div class="paper">${group('first')}${group('fit')}<button type="button" class="btn quiet" data-do="add">Add something else</button>
    <details class="fold"><summary><span><b>Where the timing comes from</b><small>Your builder’s own dates come first</small></span></summary><p>${links(SOURCES)}. Checked in December 2026.</p></details></div>`,
  { dock: dock() });
}

const tiles = (i, name, value, extra = true) => `<div class="tiles">${Object.entries(CHOICES[i.c].o).map(([k, t]) => `<label><input type="radio" name="${name}" value="${k}"${k === value ? ' checked' : ''}>${svg(i.c, k)}<span>${esc(t)}</span></label>`).join('')}${extra ? `<label><input type="radio" name="${name}" value="ask"${value === 'ask' ? ' checked' : ''}>${svg(i.c, '')}<span>Let my builder suggest</span></label>${i.ph ? `<label><input type="radio" name="${name}" value="own"${value === 'own' ? ' checked' : ''}>${photo(i.ph, '', 'pic shot')}<span>Like my picture</span></label>` : ''}` : ''}</div>`;
function answerBox(i) {
  const r = i.r; if (!r?.s) return r?.d || r?.n ? `<div class="heard"><b>Your builder said</b>${r.d ? `<p>They need this by ${date(r.d)}.</p>` : ''}${r.n ? `<p class="said">${esc(r.n)}</p>` : ''}</div>` : '';
  const s = Share.state(i), stale = r.m !== Share.mark(i);
  return `<div class="heard"><b>Your builder said</b><p>${stale ? 'About your earlier choice: ' : ''}${ANSWERS[r.s]}${r.p ? ': ' + Costs.pounds(r.p) : ''}${r.o ? ': ' + esc(CHOICES[i.c].o[r.o]) : ''}.</p>${r.o ? svg(i.c, r.o) : ''}${r.n ? `<p class="said">${esc(r.n)}</p>` : ''}${r.d ? `<p>They need this by ${date(r.d)}.</p>` : ''}
    ${s === 'cost' ? '<button type="button" class="btn" data-do="accept">Accept the extra cost</button>' : s === 'other' && r.o ? '<button type="button" class="btn" data-do="take">Go with their suggestion</button>' : ''}</div>`;
}
function edit(i) {
  page(`<div class="paper one"><p class="where">${esc(i.room)}</p><h1 tabindex="-1">${esc(title(i))}</h1><p>${i.c ? esc(CHOICES[i.c].why) : ''} <b>${late(i, plan) ? 'This may be late to change, so ask what it would cost.' : i.by === 'first' ? 'Settle it before pipes and cables go in.' : 'Settle it before things are ordered.'}</b></p>${i.c && CHOICES[i.c].law ? `<p class="fine law">${esc(CHOICES[i.c].law[0])} ${links([CHOICES[i.c].law.slice(1)])}</p>` : ''}
    <div id="answer">${answerBox(i)}</div>
    <form id="edit" autocomplete="off">${i.c ? `<fieldset class="ask"><legend>What would you like?</legend>${tiles(i, 'o', i.o)}</fieldset>` : ''}
    <label class="lab">${i.c ? 'Anything to add?' : 'What would you like?'}<textarea id="note" maxlength="${Share.MAX_TEXT}" placeholder="${i.c ? 'Size, colour, product name' : 'Describe it as you picture it'}">${esc(i.n)}</textarea></label>
    <div class="mine">${i.ph ? `${i.c ? '' : photo(i.ph, 'Your picture')}<label class="line-btn file">Change my picture<input type="file" id="own" accept="image/*"></label><button type="button" class="link" data-do="unpic">Remove my picture</button>` : '<label class="line-btn file">Add my own picture<input type="file" id="own" accept="image/*"></label>'}<p class="fine">A photo or a screenshot. A small copy goes with the plan, without the place or date it was taken. Check it doesn’t show faces, a house number, names or an address.</p><p class="msg" id="own-msg" role="alert"></p></div></form>
    ${good(i.c ? CHOICES[i.c].kind : Finished.kindOf(i.t + ' ' + i.room))}
    <button type="button" class="btn" data-do="done">Done</button><button type="button" class="link" data-do="remove">Remove, it doesn’t apply</button></div>`, { back: 'list' });
  $('own').addEventListener('change', async e => {
    const f = e.target.files[0], say = t => { if ($('own-msg')) $('own-msg').textContent = t; }; if (!f) return;
    if (!i.ph && plan.items.filter(x => x.ph).length >= Share.MAX_PICTURES) return say(`A plan holds up to ${Share.MAX_PICTURES} pictures, so the link stays short enough to send. Remove one first.`);
    say('Adding…'); let ph; try { ph = await shrink(f); } catch { return say('That picture couldn’t be used. Try a screenshot of it.'); }
    if (!plan?.items.includes(i)) return; // they moved on and removed it
    i.ph = ph; if (i.c && !i.o) i.o = 'own'; if (i.r?.yes) delete i.r.yes; save(); if (location.hash === '#item-' + i.id) { edit(i); $('own').focus({ preventScroll: true }); } toast(i.o === 'own' || !i.c ? 'Picture added.' : 'Picture added beside your choice.');
  });
  $('edit').addEventListener('input', e => { if (e.target.type === 'file') return; if (e.target.name === 'o') i.o = e.target.value; else i.n = $('note').value.trim(); if (i.r?.yes && i.r.m !== Share.mark(i)) delete i.r.yes; save(); $('answer').innerHTML = answerBox(i); });
  $('edit').addEventListener('submit', e => e.preventDefault());
}
function add() {
  const rooms = [...new Set([...plan.items.map(i => i.room), ...ROOMS])];
  page(`<div class="paper one"><h1 tabindex="-1">Add something to agree</h1><form id="add" autocomplete="off">
    <label class="lab">Room<input id="add-room" list="rooms" maxlength="40" value="${esc(plan.items[0]?.room || '')}" placeholder="Garden"></label><datalist id="rooms">${rooms.map(r => `<option value="${esc(r)}">`).join('')}</datalist>
    <label class="lab">What is it?<input id="add-title" maxlength="80" placeholder="Shelves in the alcove"></label>
    <label class="lab">How do you picture it?<textarea id="add-note" maxlength="${Share.MAX_TEXT}"></textarea></label>
    <fieldset class="ask"><legend>When does it need settling?</legend>${chips('by', { first: 'Before pipes and cables', fit: 'Before ordering and fitting' }, 'fit')}</fieldset>
    <p class="msg" id="add-msg" role="alert"></p><button class="btn">Add it</button></form>
    <h2>Or pick one with pictures</h2><ul class="rows">${Object.entries(CHOICES).map(([k, x]) => `<li><button type="button" class="row-card" data-pick="${k}">${svg(k, Object.keys(x.o).at(-1))}<span class="mid"><b>${x.t}</b><span class="want">${Object.values(x.o).length} pictures</span></span></button></li>`).join('')}</ul></div>`, { back: 'list' });
  const room = () => $('add-room').value.trim() || 'Other';
  const full = () => plan.items.length >= Share.MAX_ITEMS && ($('add-msg').textContent = `A plan holds up to ${Share.MAX_ITEMS} choices. Remove one first.`);
  $('add').addEventListener('submit', e => { e.preventDefault(); const t = $('add-title').value.trim(); if (!t) { $('add-msg').textContent = 'Say what it is first.'; $('add-title').focus(); return; } if (full()) return; plan.items.push({ id: Share.newId(6), room: room(), c: '', t, o: '', n: $('add-note').value.trim(), by: e.target.elements.by.value }); save(); go('list'); });
  $('page').querySelector('ul.rows').addEventListener('click', e => { const k = e.target.closest('[data-pick]')?.dataset.pick; if (!k || full()) return; const i = { id: Share.newId(6), room: room(), c: k, t: '', o: '', n: '', by: CHOICES[k].by }; plan.items.push(i); save(); go('item-' + i.id); });
}

// ---- What the builder sees ----
function builderPage() {
  const p = builder.plan, left = p.items.filter(i => ['waiting', 'changed'].includes(Share.state({ ...i, r: builder.r[i.id] || i.r }))).length;
  const one = i => {
    const r = builder.r[i.id] || i.r || {}, fresh = r.s && r.m === Share.mark(i), s = Share.state({ ...i, r }), open = i.c && !i.o, options = open || i.o === 'ask' ? { other: 'Suggest one', talk: ANSWERS.talk } : i.c ? ANSWERS : { ok: ANSWERS.ok, cost: ANSWERS.cost, talk: ANSWERS.talk };
    return `<li class="card ask-card" data-id="${esc(i.id)}"><div class="pair">${i.o === 'own' ? '' : svg(i.c, i.o)}<div class="mid"><small>${esc(i.room)}</small><h3>${esc(title(i))} ${isNew(builder.news, i.id)}</h3><p class="want">${open ? 'The homeowner hasn’t decided yet' : esc(i.c ? wants(i) : '')}</p></div></div>
      ${i.ph ? `<p class="cap">${i.o === 'own' || !i.c ? 'The homeowner’s picture' : 'And a picture from the homeowner'}</p>${photo(i.ph, 'The homeowner’s picture')}` : ''}${i.n ? `<p class="said">${esc(i.n)}</p>` : ''}${s === 'agreed' ? `<p class="state s-agreed">Agreed${r.yes ? ', with the extra cost' : ''}</p>` : s === 'changed' ? '<p class="state s-changed">This changed since you answered</p>' : ''}
      <form autocomplete="off">${`<fieldset class="ask"><legend>Your answer</legend>${chips('s', options, fresh ? r.s : '')}</fieldset>`}
      <div class="sub" ${fresh && r.s === 'other' ? '' : 'hidden'}>${i.c ? tiles(i, 'other', r.o, false) : ''}</div>
      <label class="lab extra"${fresh && r.s === 'cost' ? '' : ' hidden'}>How much extra, with any VAT?<input name="p" inputmode="decimal" placeholder="£" value="${fresh ? r.p ?? '' : ''}"></label>
      <label class="lab">Anything to add?<input name="n" maxlength="${Share.MAX_TEXT}" value="${esc(fresh || !r.s ? r.n : '')}"></label>
      <label class="lab">I need this settled by<input type="date" name="d" value="${esc(r.d || '')}"></label></form></li>`;
  };
  const group = by => { const all = p.items.filter(i => i.by === by); return all.length ? `<h2>${WHEN[by][0]}</h2><p>${by === 'first' ? 'Before pipes and cables go in.' : 'Before things are ordered and fitted.'}</p><ul class="rows">${all.map(one).join('')}</ul>` : ''; };
  const kinds = [...new Set(p.items.map(i => i.c && CHOICES[i.c].kind).filter(Boolean))];
  page(`<div class="head"><h1 tabindex="-1">${esc(p.name)}</h1>${builder.old ? '<p class="heard"><b>There’s a newer version of this plan.</b> Open the link in the homeowner’s latest message.</p>' : builder.news.size ? `<p><b>${builder.news.size} new or changed since you last looked.</b></p>` : ''}<p>Clear answers now mean fewer changes and fewer arguments about the bill.</p><div class="switch"><button type="button" data-tab="looks" aria-pressed="${builder.tab !== 'costs'}">How it looks</button><button type="button" data-tab="costs" aria-pressed="${builder.tab === 'costs'}">Extra costs</button></div></div>
    <div class="paper">${builder.tab === 'costs' ? builderCosts() : group('first') + group('fit') + kinds.map(good).join('')}
    <p class="fine">No account needed. Your answers stay on this device until you send them. This page is a shared record, not a change to your contract. <a href="/privacy">Privacy</a></p>
    ${PREVIEW || load(KEY) ? '' : '<button type="button" class="link" data-do="mine">I’m the homeowner. Keep this plan on this phone.</button>'}</div>`,
  { bar: 'For the builder', back: PREVIEW ? 'list' : '', dock: `<p id="left">${left ? `${left} still to answer` : ''}</p><button type="button" class="btn" data-do="reply">Send my answers</button>` });
}
// ---- Extra costs, the homeowner's side ----
const photos = new Map();
function photo(ph, alt = 'Photo from the builder', kind = 'photo') {
  if (!ph) return '';
  // A damaged photo must never stop the rest of the page from showing.
  if (!photos.has(ph)) try { photos.set(ph, URL.createObjectURL(new Blob([Uint8Array.from(atob(ph), c => c.charCodeAt(0))], { type: 'image/jpeg' }))); } catch { return ''; }
  return `<img class="${kind}" src="${photos.get(ph)}" alt="${esc(alt)}">`;
}
const each = x => x.per === 'job' ? 'for the job' : `for each ${x.per}`;
const amount = x => x.per === 'job' && x.q === 1 ? Costs.pounds(Costs.total(x)) : `${Costs.pounds(Costs.total(x))} (${x.q} × ${Costs.pounds(x.p)}${x.per === 'job' ? '' : ' a ' + x.per})`;
const sums = (w, choices, mine) => `<dl class="sum"><div><dt>Quote</dt><dd>${w.quote === '' ? 'Not entered' : Costs.pounds(w.quote)}</dd></div><div><dt>Extras agreed</dt><dd>${Costs.pounds(w.agreed)}</dd></div>${choices.map(x => `<div class="sub-sum"><dt>${esc(title(x.i))}, ${esc(x.i.room)}</dt><dd>${Costs.pounds(x.p)}${x.yes ? '' : ', not agreed yet'}</dd></div>`).join('')}${w.pending ? `<div><dt>Extras not agreed yet</dt><dd>${Costs.pounds(w.pending)}</dd></div>` : ''}${w.expect === '' ? '' : `<div class="big"><dt>${mine ? 'Expect to pay' : 'Agreed total'}</dt><dd>${Costs.pounds(w.expect)}</dd></div>`}</dl>`;
function costs() {
  const w = Share.sums(plan), n = Object.values(w.at).filter(s => s === 'decide').length, rank = { decide: 0, ask: 1, noprice: 2, within: 3, yes: 3, no: 4 };
  const some = k => plan.costs.filter(x => x.k === k).sort((a, b) => rank[w.at[a.id]] - rank[w.at[b.id]]);
  const card = x => { const s = w.at[x.id], might = x.k === 'might';
    return `<li class="card cost" data-cost="${esc(x.id)}"><h3>${esc(x.w)} ${isNew(news, x.id)}</h3>${x.p === '' ? '' : `<p class="price">${might ? `${Costs.pounds(x.p)} ${esc(each(x))}` : esc(amount(x))}</p>`}${x.n ? `<p class="said">${esc(x.n)}</p>` : ''}${photo(x.ph)}
      ${x.a ? `<p>You said: ${esc(x.a)}</p>` : ''}<p class="state s-${s}">${might && s === 'yes' ? (x.cap ? `Agreed, up to ${x.cap} without asking` : 'Price agreed, ask me first') : COST[s]}</p>
      ${s === 'decide' && might ? `<label class="lab gap-top">How many can they do without asking you first?<input type="number" min="0" max="999" inputmode="numeric" class="cap" value="${x.cap || 0}"></label><p class="fine">Useful if you can’t be there every day. Leave it at 0 to be asked each time.</p>` : ''}
      ${s === 'decide' || s === 'ask' ? `<div class="two"><button type="button" class="btn" data-say="yes">${might ? 'Agree the price' : 'Yes, go ahead'}</button><button type="button" class="btn quiet" data-say="no">No</button></div><button type="button" class="link" data-say="ask">Ask a question first</button>` : ''}
      ${s === 'yes' || s === 'no' ? '<button type="button" class="link" data-say="">Change my answer</button>' : ''}${might && s === 'noprice' ? '<button type="button" class="link" data-say="gone">Remove, it doesn’t apply</button>' : ''}</li>`; };
  const found = some('found'), might = some('might');
  page(`<div class="head"><h1 tabindex="-1">${n ? `${n} ${n === 1 ? 'price needs' : 'prices need'} your decision` : 'Extra costs'}</h1><p>Some problems only show once work starts. Agree the price early, and nobody is surprised by the bill.</p>${tabs('costs')}</div>
    <div class="paper">${sums(w, Share.extras(plan), true)}<label class="lab">Change the quote<input id="quote" inputmode="decimal" placeholder="£" value="${plan.quote}"></label>
    ${found.length ? `<h2>Found so far</h2><p>Decide before it’s covered up.</p><ul class="rows">${found.map(card).join('')}</ul>` : ''}
    <h2>What might turn up</h2><p>Common examples. Your builder adds the prices, and anything else they expect.</p><ul class="rows">${might.map(card).join('')}</ul>
    <form id="more" autocomplete="off"><label class="lab gap-top">Something else that might turn up<input id="more-what" maxlength="80"></label><button class="btn quiet">Add it</button></form>
    <details class="fold" id="bill-fold"><summary><span><b>Check the final bill</b><small>Compare it with what you both agreed</small></span></summary><label class="lab">Total on the bill<input id="bill" inputmode="decimal" placeholder="£"></label><div id="bill-says" role="status"></div></details>
    <details class="fold"><summary><span><b>Can a quote go up?</b><small>What Citizens Advice says</small></span></summary><p>With a quote, a trader can’t charge more without a good reason. One good reason is that they told you about extra work and you agreed to pay for it. Another is that the quoted price was obviously a mistake.</p><p>An estimate is different. It’s a best guess, and the final price should be reasonable.</p><p class="fine">Source: ${links([['Citizens Advice: problems with cost', 'https://www.citizensadvice.org.uk/consumer/builders-and-home-improvements/problems-with-cost']])}. Checked in December 2026. General information, not legal advice.</p></details></div>`, { dock: dock() });
  $('quote').addEventListener('change', e => { plan.quote = Costs.money(e.target.value); save(); costs(); });
  $('more').addEventListener('submit', e => { e.preventDefault(); const t = $('more-what').value.trim(); if (!t || plan.costs.length >= Costs.MAX) return; plan.costs.push({ id: Share.newId(6), k: 'might', w: t, per: 'job', p: '', n: '', s: '', a: '', m: '', cap: 0 }); save(); costs(); });
  $('bill').addEventListener('input', e => {
    const b = Costs.money(e.target.value), gap = b === '' || w.expect === '' ? null : Math.round((b - w.expect) * 100) / 100, box = $('bill-says');
    if (b === '') box.innerHTML = ''; else if (gap === null) box.innerHTML = '<p>Enter the quote above first.</p>';
    else if (gap <= 0) box.innerHTML = `<p><b>${gap ? `That’s ${Costs.pounds(-gap)} less than you agreed.` : 'That matches what you agreed.'}</b></p>`;
    else { const say = `Hello, thank you for the bill for “${plan.name}”. It’s ${Costs.pounds(b)}, and I was expecting ${Costs.pounds(w.expect)} from the quote and the extras we agreed. Could you tell me what the other ${Costs.pounds(gap)} is for?`; box.innerHTML = `<p><b>That’s ${Costs.pounds(gap)} more than you agreed.</b> There may be a fair reason, so ask first.</p><p class="message">${esc(say)}</p><button type="button" class="btn quiet" id="copy-bill">Copy the message</button>`; $('copy-bill').addEventListener('click', () => navigator.clipboard.writeText(say).then(() => toast('Copied.'), () => toast('Select the message to copy it.'))); }
  });
}
$('page').addEventListener('click', e => {
  const b = e.target.closest('[data-say]'); if (!b || !plan || builder) return;
  const box = b.closest('[data-cost]'), x = plan.costs.find(y => y.id === box.dataset.cost), s = b.dataset.say;
  if (s === 'gone') { const n = plan.costs.indexOf(x); plan.costs.splice(n, 1); save(); costs(); return toast('Removed.', () => { plan.costs.splice(n, 0, x); save(); show(); }); }
  if (s === 'ask') { sheet('Ask a question', `<label class="lab">What would you like to know?<textarea id="question" maxlength="300">${esc(x.a)}</textarea></label><button type="button" class="btn" id="ask-it">Add my question</button>`); $('question').focus(); $('ask-it').addEventListener('click', () => { const t = $('question').value.trim(); if (!t) return; Costs.decide(x, 'ask', t); save(); $('sheet').close(); costs(); toast('Send it to your builder when you’re ready.'); }); return; }
  if (!s) { x.s = ''; x.a = ''; x.m = ''; } else { if (s === 'yes' && x.k === 'might') x.cap = Math.min(999, Math.max(0, Math.floor(Number(box.querySelector('.cap')?.value) || 0))); Costs.decide(x, s); }
  save(); costs(); if (s) toast('Saved. Send the changes so your builder knows.');
});

// ---- Extra costs, the builder's side ----
const TOLD = { noprice: 'No price yet', decide: 'Waiting for the homeowner', yes: 'The homeowner said yes', no: 'The homeowner said no', ask: 'The homeowner has a question', within: 'Within the agreed limit, so you can go ahead' };
function builderCosts() {
  const w = Share.sums({ ...builder.plan, costs: builder.costs }), might = builder.costs.filter(x => x.k === 'might'), found = builder.costs.filter(x => x.k === 'found');
  return `${sums(w, Share.extras(builder.plan))}<button type="button" class="btn" data-do="found">I’ve found something</button>${found.length ? `<h2>Found so far</h2><ul class="rows">${found.map(x => `<li class="card cost"><h3>${esc(x.w)} ${isNew(builder.news, x.id)}</h3><p class="price">${esc(amount(x))}</p>${x.n ? `<p class="said">${esc(x.n)}</p>` : ''}${photo(x.ph)}<p class="state s-${w.at[x.id]}">${TOLD[w.at[x.id]]}</p>${x.a ? `<p class="said">“${esc(x.a)}”</p>` : ''}${builder.plan.costs.some(y => y.id === x.id) && ['yes', 'no'].includes(w.at[x.id]) ? '' : `<button type="button" class="link" data-found="${esc(x.id)}">Change it</button>`}</li>`).join('')}</ul>` : ''}
    <h2>What might turn up</h2><p>Give a price now for anything likely. If it happens, the homeowner already knows what it costs, so you’re less likely to argue over it later.</p>
    <ul class="rows">${might.map(x => `<li class="card cost" data-might="${esc(x.id)}"><h3>${esc(x.w)} ${isNew(builder.news, x.id)}</h3>${w.at[x.id] === 'yes' ? `<p class="price">${Costs.pounds(x.p)} ${esc(each(x))}</p><p class="state s-yes">${x.cap ? `Agreed. Go ahead with up to ${x.cap} without asking` : 'Price agreed. Ask before you start'}</p>` : `${x.a ? `<p>The homeowner asked: ${esc(x.a)}</p>` : ''}<label class="lab gap-top">Price ${esc(each(x))}, with any VAT<input inputmode="decimal" placeholder="£" name="p" value="${x.p}"></label><label class="lab">Anything to add?<input name="n" maxlength="300" value="${esc(x.n)}"></label>`}</li>`).join('')}</ul>
    <form id="b-more" autocomplete="off"><label class="lab gap-top">Something else that might turn up<input id="b-what" maxlength="80"></label><button class="btn quiet">Add it</button></form>`;
}
function keepBuilder() { if (!PREVIEW) if (!store(MY_ANSWERS + builder.plan.id, { r: builder.r, costs: builder.costs, ver: builder.ver, marks: builder.marks, news: [...builder.news], known: builder.known })) toast('This browser isn’t saving your answers. Send them before you close the page.'); }
async function shrink(file) {
  const bmp = await createImageBitmap(file); let side = 420, q = .6;
  for (let n = 0; n < 9; n++, side *= .85, q = Math.max(.35, q - .05)) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.max(1, bmp.width * k); c.height = Math.max(1, bmp.height * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); const s = c.toDataURL('image/jpeg', q).split(',')[1];
    if (s.length <= Costs.MAX_PHOTO) return s;
  }
  throw Error('That photo is too big');
}
function foundSheet(old) {
  const agreed = builder.costs.filter(x => x.k === 'might' && x.p !== ''); let ph = old?.ph || '';
  sheet(old ? 'Change what you found' : 'What did you find?', `<form id="found-form" autocomplete="off">${old || !agreed.length ? '' : `<label class="lab">Is it one of these?<select id="f-from"><option value="">No, something else</option>${agreed.map(x => `<option value="${esc(x.id)}">${esc(x.w)}, ${Costs.pounds(x.p)} ${esc(each(x))}</option>`).join('')}</select></label>`}
    <label class="lab" id="f-what-row">What is it?<input id="f-what" maxlength="80" value="${esc(old?.w || '')}"></label>
    <div class="two"><label class="lab">How many?<input id="f-q" inputmode="decimal" value="${old?.q || 1}"></label><label class="lab">Price for each<input id="f-p" inputmode="decimal" placeholder="£" value="${old?.p ?? ''}"></label></div>
    <label class="lab">What needs doing?<textarea id="f-n" maxlength="300">${esc(old?.n || '')}</textarea></label>
    <label class="lab">Photo<input type="file" id="f-photo" accept="image/*"></label><div id="f-pic">${photo(ph)}</div><p class="fine">A small copy goes with your message. Send the full photo in the chat too.</p>
    <p class="msg" id="f-msg" role="alert"></p><button class="btn">Add it</button></form>`);
  $('f-from')?.addEventListener('change', e => { const x = builder.costs.find(y => y.id === e.target.value); $('f-what-row').hidden = !!x; $('f-what').value = x?.w || ''; $('f-p').value = x ? x.p : ''; $('f-p').readOnly = !!x; });
  $('f-photo').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; $('f-msg').textContent = ''; try { ph = await shrink(f); $('f-pic').innerHTML = photo(ph); } catch { $('f-msg').textContent = 'That photo couldn’t be used. Send it in the chat instead.'; } });
  $('found-form').addEventListener('submit', e => {
    e.preventDefault(); const from = builder.costs.find(y => y.id === $('f-from')?.value), what = $('f-what').value.trim(), p = Costs.money($('f-p').value), q = Costs.money($('f-q').value);
    if (!what || p === '' || !q || q > 9999) { $('f-msg').textContent = !what ? 'Say what you found.' : p === '' ? 'Enter a price.' : 'Enter how many.'; return; }
    if (!old && builder.costs.length >= Costs.MAX) { $('f-msg').textContent = 'This plan is full.'; return; }
    const x = old || { id: Share.newId(6), k: 'found', s: '', a: '', m: '' }; Object.assign(x, { w: what, per: from?.per || old?.per || 'job', p, q, n: $('f-n').value.trim(), from: from?.id || old?.from || '' }); if (ph) x.ph = ph;
    if (!old) builder.costs.push(x); keepBuilder(); $('sheet').close(); builderPage(); toast('Added. Send it before you cover it up.');
  });
}
$('page').addEventListener('click', e => { const t = e.target.closest('[data-tab]'), f = e.target.closest('[data-found]'); if (t) { builder.tab = t.dataset.tab; builderPage(); $('page').querySelector('[data-tab][aria-pressed=true]').focus(); } if (f) foundSheet(builder.costs.find(x => x.id === f.dataset.found)); });
$('page').addEventListener('submit', e => { if (e.target.id !== 'b-more') return; e.preventDefault(); const t = $('b-what').value.trim(); if (!t || builder.costs.length >= Costs.MAX) return; builder.costs.push({ id: Share.newId(6), k: 'might', w: t, per: 'job', p: '', n: '', s: '', a: '', m: '', cap: 0 }); keepBuilder(); builderPage(); });
$('page').addEventListener('input', e => { const box = e.target.closest('[data-might]'); if (!builder || !box) return; const x = builder.costs.find(y => y.id === box.dataset.might); x[e.target.name] = e.target.name === 'p' ? Costs.money(e.target.value) : e.target.value.trim(); keepBuilder(); });

const askedOf = form => builder.plan.items.find(i => i.id === form.closest('[data-id]').dataset.id);
$('page').addEventListener('input', e => {
  const f = e.target.form; if (!builder || !f?.closest('[data-id]')) return;
  const i = askedOf(f), v = new FormData(f), s = v.get('s') || '';
  f.querySelector('.sub').hidden = s !== 'other'; f.querySelector('.extra').hidden = s !== 'cost';
  builder.r[i.id] = { s, n: String(v.get('n')).trim(), d: v.get('d') || '', m: Share.mark(i), ...(s === 'cost' ? { p: Costs.money(v.get('p')) } : {}), ...(s === 'other' && v.get('other') ? { o: v.get('other') } : {}) };
  keepBuilder();
  const left = builder.plan.items.filter(x => ['waiting', 'changed'].includes(Share.state({ ...x, r: builder.r[x.id] || x.r }))).length;
  $('left').textContent = left ? `${left} still to answer` : '';
});
function openAsBuilder(p) { const old = PREVIEW ? null : load(MY_ANSWERS + p.id); builder = { plan: p, r: {}, tab: p.items.every(i => /roof/i.test(i.room)) ? 'costs' : 'looks' }; for (const i of p.items) if (old?.r?.[i.id]) builder.r[i.id] = old.r[i.id]; builder.r = Share.cleanAnswers({ v: 1, plan: p.id, r: builder.r }, CHOICES, p).r;
  for (const i of p.items) if (Share.state(i) === 'agreed' && builder.r[i.id]?.m !== Share.mark(i)) delete builder.r[i.id]; // the homeowner took their suggestion, so the old answer is done with
  // The homeowner's decisions come from their link. The builder's own unsent prices and finds are put back on top.
  const known = Array.isArray(old?.known) ? old.known : [], here = new Set(p.costs.map(x => x.id));
  builder.costs = structuredClone(p.costs);
  Costs.merge(builder.costs, Costs.clean(old?.costs, x => typeof x === 'string' && /^[a-z0-9]{1,12}$/.test(x) ? x : '').filter(x => here.has(x.id) || !known.includes(x.id))); // not ones the homeowner has removed
  // The highest number is the current version. What changed since the last one this phone opened is marked as new.
  const before = old?.ver || 0, marks = Object.fromEntries([...p.items.map(i => [i.id, Share.mark(i) + (i.r?.yes ? 'y' : '')]), ...p.costs.map(x => [x.id, x.s + x.m + x.a])]);
  builder.old = p.ver < before; builder.ver = Math.max(p.ver, before);
  builder.news = new Set(!before ? [] : p.ver > before ? Object.keys(marks).filter(k => old.marks?.[k] !== marks[k]) : old.news || []);
  builder.marks = p.ver >= before ? marks : old.marks; builder.known = [...new Set([...known, ...here])];
  if (!PREVIEW) keepBuilder();
}

// ---- Sending ----
const linkFor = (kind, data) => location.origin + '/#' + kind + '=' + data;
function sendSheet(name, text, link, note, inside, after) {
  const can = !!navigator.share && !PREVIEW, whole = `${text}\n\n${link}`, far = 'whatsapp://send?text=' + encodeURIComponent(whole);
  // This opens the app itself. The usual wa.me address is a web page, so it would hand the whole plan to a website on the way.
  // A photo makes a long message, and the phone's own share screen handles that better.
  const wa = !PREVIEW && /iPhone|iPad|Android/.test(navigator.userAgent) && (far.length < 7000 || !can) ? far : '', risky = Share.contact(whole.replace(link, '') + ' ' + inside);
  sheet(name, `${risky ? `<p class="warn"><b>This holds ${risky}.</b> Anyone with the link can read it. Take it out unless they need it.</p>` : ''}<p class="message">${esc(text)}</p><p>${note}</p>${wa ? `<a class="btn" id="do-wa" href="${esc(wa)}">Send on WhatsApp</a>` : ''}${can ? `<button type="button" class="btn${wa ? ' quiet' : ''}" id="do-share">${wa ? 'Send another way' : 'Send'}</button>` : ''}<button type="button" class="btn${can || wa ? ' quiet' : ''}" id="do-copy">Copy the message</button><p class="msg" id="sent-msg" role="status"></p><label class="lab" id="by-hand" hidden>Copy this yourself<textarea readonly></textarea></label>`);
  $('do-wa')?.addEventListener('click', () => after?.());
  $('do-share')?.addEventListener('click', () => navigator.share({ text: whole }).then(() => { after?.(); $('sheet').close(); }, () => {}));
  $('do-copy').addEventListener('click', () => navigator.clipboard.writeText(whole).then(() => { $('sent-msg').textContent = 'Copied. Paste it into WhatsApp, a text or an email.'; after?.(); }, () => { $('by-hand').hidden = false; $('by-hand').querySelector('textarea').value = whole; $('by-hand').querySelector('textarea').select(); }));
}
const words = p => [p.name, ...p.items.flatMap(i => [i.room, i.t, i.n, i.r?.n]), ...p.costs.flatMap(x => [x.w, x.n, x.a])].filter(Boolean).join(' \n ');
async function send() {
  if (sent !== stamp(plan)) { plan.ver++; sent = null; news.clear(); save(); }
  const packed = await Share.pack({ ...plan, costs: plan.costs.map(({ ph, ...x }) => x) }); // the builder already has the photos
  if (PREVIEW) { openAsBuilder(Share.cleanPlan(await Share.unpack(packed), CHOICES)); history.pushState(null, '', '#builder'); show(); toast('This is what your builder would see.'); return; }
  sendSheet('Send to my builder', `Hello, here’s how I’d like the work to look for “${plan.name}”. Please open the link to tell me what’s included, what costs extra and what might turn up.${decided()}`, linkFor('plan', packed),
    (plan.items.some(i => i.ph) ? 'A small copy of each picture goes with it. ' : '') + 'The plan travels inside the link. We don’t keep a copy. Anyone with the link can read it, so leave out private details. The browser history on any phone that opens it may keep the plan too.', words(plan), () => { sent = stamp(plan); save(); });
}
// The message says each decision in words too, so it is clear even without opening the link.
function decided() {
  const l = plan.costs.filter(x => x.k === 'found' && x.s && x.m === Costs.mark(x)); if (!l.length) return '';
  const w = Share.sums(plan); return '\n\n' + l.map(x => `${x.s === 'yes' ? 'Yes to' : x.s === 'no' ? 'No to' : 'A question about'} ${x.w}, ${Costs.pounds(Costs.total(x))}${x.a ? ': ' + x.a : ''}`).join('\n') + (w.expect === '' ? '' : `\nAgreed total: ${Costs.pounds(w.expect)}`);
}
async function reply() {
  const r = {}; for (const [k, x] of Object.entries(builder.r)) if (x.s || x.d || x.n) r[k] = x;
  const free = Object.entries(r).find(([, x]) => x.s === 'cost' && !x.p);
  if (free) { builder.tab = 'looks'; builderPage(); toast('Say how much extra it costs.'); $('page').querySelector(`[data-id="${free[0]}"]`).scrollIntoView({ block: 'center' }); return; }
  const lost = Object.entries(r).find(([k, x]) => x.s === 'other' && !x.o && !x.n);
  const was = new Map(builder.plan.costs.map(x => [x.id, x])), costs = builder.costs.filter(x => { const y = was.get(x.id); return !y || y.p !== x.p || y.n !== x.n || y.q !== x.q || y.w !== x.w || y.ph !== x.ph && x.ph; });
  const found = costs.filter(x => x.k === 'found');
  if (!Object.keys(r).length && !costs.length) return toast('Answer at least one first.');
  if (lost) { builder.tab = 'looks'; builderPage(); toast('Pick or describe what you’d suggest.'); $('page').querySelector(`[data-id="${lost[0]}"]`).scrollIntoView({ block: 'center' }); return; }
  const packed = await Share.pack({ v: 1, plan: builder.plan.id, at: Date.now(), r, costs });
  if (PREVIEW) { const a = Share.cleanAnswers(await Share.unpack(packed), CHOICES, plan); builder = null; take(a); return; }
  sendSheet('Send my answers', `Hello, here are my answers about “${builder.plan.name}”.${found.map(x => `\nFound: ${x.w}, ${Costs.pounds(Costs.total(x))}.`).join('')} Please open the link on the phone that has your plan${found.length ? ', and say yes or no before it’s covered up' : ''}.`, linkFor('answer', packed), 'Send this back to the homeowner. The answers travel inside the link, and the browser history on the phone that opens it may keep them.', words({ items: Object.values(r).map(x => ({ r: x })), costs }));
}
function take(a) {
  const then = new Map([...plan.items, ...plan.costs].map(x => [x.id, JSON.stringify(x)]));
  let n = 0; try { n = Share.merge(plan, a); } catch (x) { go('list'); return toast(x.message); }
  const now = JSON.stringify; for (const x of [...plan.items, ...plan.costs]) if (now(x) !== then.get(x.id)) news.add(x.id);
  save(); go(Object.values(Share.sums(plan).at).includes('decide') ? 'costs' : 'list'); toast(n ? `${n} ${n === 1 ? 'answer' : 'answers'} from your builder.` : 'You already have these answers, or newer ones.');
}
const OPEN = 'work-plan-open';
async function receive(found) {
  // Take the plan out of the address bar and the back button. The browser's own history may still hold the full link, and a page can't remove it.
  try { sessionStorage.setItem(OPEN, JSON.stringify(found)); } catch {}
  history.replaceState(null, '', found.kind === 'plan' ? '#builder' : '#answers');
  try {
    const v = await Share.unpack(found.data);
    if (found.kind === 'plan') { const p = Share.cleanPlan(v, CHOICES); openAsBuilder(p); builderPage(); return; }
    try { sessionStorage.removeItem(OPEN); } catch {}
    const a = Share.cleanAnswers(v, CHOICES, plan);
    if (!plan || a.plan !== plan.id) return lostAnswers();
    take(Share.cleanAnswers(v, CHOICES, plan));
  } catch (x) { page(`<section class="hello"><h1 tabindex="-1">That link didn’t work</h1><p>${esc(x.message)}</p><a class="btn" href="#list">${plan ? 'Go to my plan' : 'Start a plan'}</a></section>`); }
}
const lostAnswers = () => page(`<section class="hello"><h1 tabindex="-1">Your plan isn’t in this browser</h1><p>These answers belong to a plan that was made somewhere else. Copy the whole message, open the plan where you made it, then choose Menu and “Add my builder’s answers”.</p><p>On an iPhone, a plan made from the home screen is kept apart from Safari.</p><a class="btn quiet" href="#list">${plan ? 'Go to my plan' : 'Start a new plan'}</a></section>`);
const asText = () => [plan.name, '', ...['agreed', 'waiting', 'changed', 'cost', 'other', 'talk', 'open'].flatMap(s => { const l = plan.items.filter(i => Share.state(i) === s); return l.length ? [STATES[s] + ':', ...l.map(i => `- ${i.room}, ${title(i)}: ${wants(i)}${i.c && i.n ? '. ' + i.n : ''}${i.ph ? '. Picture added' : ''}${i.r?.p ? `. Extra ${Costs.pounds(i.r.p)}` : ''}${i.r?.n ? `. Builder: ${i.r.n}` : ''}`), ''] : []; }), ...(plan.costs.some(x => x.k === 'found') || plan.quote !== '' ? costText() : [])].join('\n').trim();
function costText() { const w = Share.sums(plan); return [`Quote: ${w.quote === '' ? 'not entered' : Costs.pounds(w.quote)}`, ...plan.costs.filter(x => x.k === 'found').map(x => `- ${x.w}: ${amount(x)}. ${COST[w.at[x.id]]}`), `Extras agreed: ${Costs.pounds(w.agreed)}`, ...(w.expect === '' ? [] : [`Agreed total: ${Costs.pounds(w.expect)}`])]; }

const BOARD = window.PLAN_BOARD || '/feedback', board = () => `<a class="line-btn" href="${esc(BOARD)}" data-news="">Ideas and feedback</a>`;
const wipe = PREVIEW ? '' : '<button type="button" class="line-btn" data-do="wipe">Delete everything on this device</button>';
function menu() {
  sheet('Menu', builder && !PREVIEW ? '<p>You’re answering a homeowner’s plan. Your answers stay on this device until you send them.</p>' + board() + wipe + '<p><a href="/privacy">Privacy</a></p>' : `${plan ? `<button type="button" class="line-btn" data-do="text">Copy the plan as text</button><button type="button" class="line-btn" data-do="paste">Add my builder’s answers</button><fieldset class="ask gap-top"><legend>How far has the work got?</legend>${chips('menu-now', NOW, plan.now)}</fieldset><button type="button" class="line-btn" data-do="new">Start a new plan</button>` : ''}
    <a class="line-btn" href="${PREVIEW ? esc(window.PLAN_PREVIEW) : '/check'}">Check a payment, private to me</a>${board()}${wipe}${PREVIEW ? '' : '<p class="fine"><a href="/privacy">Privacy</a></p>'}<p class="msg" id="menu-msg" role="status"></p>`);
}
$('open-menu').addEventListener('click', () => { menu(); if (!PREVIEW) Mine.badge(); });
$('sheet').addEventListener('change', e => { if (e.target.name === 'menu-now') { plan.now = e.target.value; save(); show(); } });

// A made-up job, to show the idea at a glance.
function example() {
  const id = () => Share.newId(6), boards = { id: id(), k: 'might', w: 'Rotten boards under the roof covering', per: 'sheet', p: 65, n: 'We can’t see them until the old covering is off.', cap: 1 }; Costs.decide(boards, 'yes');
  const pick = (room, c, o, r) => { const i = { id: id(), room, c, t: '', o, n: '', by: CHOICES[c].by }; if (r) i.r = { ...r, m: Share.mark(i) }; return i; };
  return Share.cleanPlan({ v: 1, id: Share.newId(), ver: 1, name: 'Example: utility room', now: 'first', quote: 2800, costs: [boards,
    { id: id(), k: 'found', w: boards.w, per: 'sheet', p: 65, q: 3, from: boards.id, n: 'Three boards by the gutter are soft. The rest are sound.' },
    { id: id(), k: 'might', w: 'Worn lead or flashing', per: 'metre', p: '', n: '' }],
    items: [pick('Utility room', 'sockets', 'mid', { s: 'ok' }), pick('Utility room', 'pipes', 'hidden', { s: 'cost', p: 140, n: 'The wall is brick, so it takes longer' }), pick('Utility room', 'pattern', 'herring', { s: 'other', o: 'brick', n: 'Less waste, and a day quicker' }), pick('Utility room', 'lights', '', { s: '', d: new Date(Date.now() + 12 * 864e5).toISOString().slice(0, 10) })] }, CHOICES);
}

const DO = {
  wipe: () => Mine.wipeSheet(sheet),
  example: () => { plan = example(); sent = null; save(); go('costs'); toast('This job is made up. Start your own from the menu.'); },
  found: () => foundSheet(),
  add: () => go('add'), send, reply, done: () => go('list'),
  remove: () => { const n = plan.items.findIndex(i => 'item-' + i.id === location.hash.slice(1)), [gone] = plan.items.splice(n, 1); save(); go('list'); toast('Removed.', () => { plan.items.splice(n, 0, gone); save(); show(); }); },
  accept: () => { const i = item(location.hash.slice(6)); i.r.yes = true; save(); edit(i); toast('Accepted. Send the changes so your builder knows.'); },
  take: () => { const i = item(location.hash.slice(6)), was = structuredClone(i), had = !!i.ph; i.o = i.r.o; delete i.ph; i.r = { ...i.r, s: 'ok', m: Share.mark(i) }; delete i.r.o; save(); edit(i); // their picture showed the old choice
    toast(had ? 'Agreed, and your picture was taken off. Send the changes.' : 'Agreed. Send the changes so your builder knows.', had && (() => { const n = plan.items.indexOf(i); if (n >= 0) plan.items[n] = was; save(); show(); })); },
  unpic: () => { const i = item(location.hash.slice(6)), was = { ph: i.ph, o: i.o }; delete i.ph; if (i.o === 'own') i.o = ''; if (i.r?.yes && i.r.m !== Share.mark(i)) delete i.r.yes; save(); edit(i); toast('Picture removed.', () => { Object.assign(i, was); save(); show(); }); },
  mine: () => { plan = builder.plan; sent = null; builder = null; save(); go('list'); },
  text: () => navigator.clipboard.writeText(asText()).then(() => { $('menu-msg').textContent = 'Copied. Keep it with your written agreement.'; }, () => sheet('Your plan', `<p class="message">${esc(asText())}</p>`)),
  paste: () => { sheet('Add my builder’s answers', '<label class="lab">Paste the whole message<textarea id="pasted"></textarea></label><button type="button" class="btn" data-do="pasted">Add the answers</button><p class="msg" id="paste-msg" role="alert"></p>'); $('pasted').focus(); },
  pasted: async () => { const f = Share.find($('pasted').value); if (f?.kind !== 'answer') { $('paste-msg').textContent = 'There’s no builder’s answer in that. Copy the whole message, with its link.'; return; } try { const a = Share.cleanAnswers(await Share.unpack(f.data), CHOICES, plan); if (a.plan !== plan.id) throw Error('Those answers are for a different plan.'); $('sheet').close(); take(a); } catch (x) { $('paste-msg').textContent = x.message; } },
  new: () => { const old = { plan, sent }; plan = null; sent = null; $('sheet').close(); try { localStorage.removeItem(KEY); } catch {} go('new'); toast('Your old plan was cleared.', () => { ({ plan, sent } = old); save(); go('list'); }); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (b) return void DO[b.dataset.do]();
  const a = e.target.closest('a[href^="#"]'); if (a) { e.preventDefault(); builder = null; go(a.hash.slice(1)); }
});
$('back').addEventListener('click', () => { builder = null; go($('back').dataset.to); });

// ---- Moving between pages ----
function show() {
  const found = Share.find(location.hash); if (found) return void receive(found);
  const at = location.hash.slice(1);
  if (builder && at === 'builder') builderPage();
  else if (at === 'builder' && !PREVIEW) { let f = null; try { f = JSON.parse(sessionStorage.getItem(OPEN)); } catch {} if (f?.kind === 'plan') receive(f); else page('<section class="hello"><h1 tabindex="-1">Open the link again</h1><p>Go back to the homeowner’s message and tap the link. Any answers you’ve started are still on this phone.</p></section>'); }
  else { builder = null; if (!plan) start(); else if (at === 'add') add(); else if (at === 'costs') costs(); else if (at.startsWith('item-') && item(at.slice(5))) edit(item(at.slice(5))); else list(); }
}
function go(to) { if (location.hash !== '#' + to) history.pushState(null, '', '#' + to); show(); scrollTo(0, 0); $('page').querySelector('h1')?.focus({ preventScroll: true }); }
addEventListener('popstate', () => { show(); scrollTo(0, 0); });

const kept = load(KEY);
if (kept?.plan) try { plan = Share.cleanPlan(kept.plan, CHOICES); sent = kept.sent || null; } catch {}
if (!PREVIEW) Mine.badge();
if (!PREVIEW && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
show();
}
