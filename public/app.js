{
const $ = id => document.getElementById(id), E = RiskEngine, gbp = E.gbp, KEY = 'builder-risk-check-1';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const copy = o => JSON.parse(JSON.stringify(o));
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// ---- Questions ----
const SURE = 'Not sure';
const QUESTIONS = {
  job: [
    ['nation', 'Where is the home?', [['ew', 'England or Wales'], ['sc', 'Scotland'], ['ni', 'Northern Ireland']]],
    ['where', 'Where did you agree the job?', [['home', 'At my home'], ['remote', 'By phone or online'], ['premises', 'At the builder’s premises'], ['unknown', 'Not agreed, or not sure']]]],
  money: [
    ['timing', 'When are payments due?', [['finished', 'After a stage is finished'], ['dates', 'On set dates'], ['before', 'Before a stage starts'], ['unknown', SURE]]],
    ['pay', 'How do you pay?', [['credit', 'Credit card, at least partly'], ['debit', 'Debit card'], ['transfer', 'Bank transfer'], ['cash', 'Cash'], ['trusted', 'Trusted Payments app'], ['unknown', 'Not decided']]],
    ['materials', 'Have you paid for materials that have not arrived?', [['none', 'None paid for early'], ['arrived', 'All arrived'], ['waiting', 'Some have not arrived'], ['unknown', SURE]]],
    ['extras', 'Has there been extra work?', [['priced', 'Yes, priced in writing first'], ['unpriced', 'Yes, some with no written price'], ['unknown', 'No, or not sure']]]],
  builder: [
    ['references', 'Recent references', [['yes', 'Checked and good'], ['no', 'Refused'], ['unknown', 'Not checked']]],
    ['insurance', 'Public liability insurance', [['yes', 'Seen the certificate'], ['no', 'Asked, none shown'], ['unknown', 'Not checked']]],
    ['trader', 'Company or sole trader?', [['company', 'Limited company'], ['sole', 'Sole trader'], ['unknown', SURE]]]],
  company: [
    ['c-status', 'Company status', [['active', 'Active'], ['insolvent', 'Liquidation, administration or similar'], ['dissolved', 'Dissolved'], ['unknown', 'Not checked']]],
    ['c-overdue', 'Is anything marked overdue?', [['no', 'No'], ['yes', 'Yes'], ['unknown', 'Not checked']]],
    ['c-closed', 'Did its directors run other companies that became insolvent?', [['no', 'None found'], ['yes', 'Yes'], ['unknown', 'Not checked']]]],
  agreement: [['contract', 'What do you have?', [['signed', 'Signed contract'], ['messages', 'Emails, messages or an accepted quote'], ['verbal', 'Spoken only'], ['none', 'Nothing agreed yet'], ['unknown', SURE]]]]
};
const BEHAVIOUR = [['asksEarly', 'Asked for money before the stage was finished'], ['missedDays', 'Missed days without telling me'], ['stopped', 'Has stopped turning up'], ['slowReplies', 'Replies more slowly than before'], ['pressure', 'Rushed me to decide or pay'], ['noAddress', 'I only have a mobile number or no full address']];

// ---- A job, and the made-up examples ----
const blank = () => ({ nation: 'ew', where: 'unknown', pay: 'unknown', trader: 'unknown', references: 'unknown', insurance: 'unknown', contract: 'unknown', timing: 'unknown', materials: 'unknown', extras: 'unknown', company: { status: 'unknown', overdue: 'unknown', closed: 'unknown', months: '' }, behaviour: {}, terms: {}, stages: [{ name: '', price: '', paid: '', done: 0 }] });
const stage = (name, price, paid, done) => ({ name, price, paid, done });
const terms = (...missing) => Object.fromEntries(E.TERMS.map(t => [t[0], missing.includes(t[0]) ? 'no' : 'yes']));
const EXAMPLES = {
  ahead: { ...blank(), where: 'home', pay: 'transfer', timing: 'dates', materials: 'waiting', trader: 'company', contract: 'messages', company: { status: 'active', overdue: 'no', closed: 'unknown', months: 19 }, behaviour: { missedDays: true }, terms: terms('dates', 'snagging', 'disputes', 'insurance'), stages: [stage('Strip out and prepare', 4000, 4000, 100), { ...stage('Plumbing and electrics', 7000, 7000, 30), kind: 'first' }, stage('Plastering', 5000, 2000, 0), stage('Kitchen and finish', 8000, 0, 0)] },
  steady: { ...blank(), where: 'home', pay: 'credit', timing: 'finished', materials: 'none', trader: 'sole', contract: 'signed', references: 'yes', insurance: 'yes', terms: terms(), stages: [stage('Strip out and prepare', 3000, 3000, 100), stage('Tiling and plumbing', 5000, 3000, 80), stage('Fit bathroom', 4000, 0, 0)] },
  start: { ...blank(), contract: 'none', stages: [stage('Groundwork', 9000, 0, 0), stage('Walls and roof', 18000, 0, 0), stage('Inside work', 11000, 0, 0)] }
};
// While an example is showing, the person's own job waits in mine, so an example can never replace it.
let d = copy(EXAMPLES.ahead), example = true, quotes = {}, mine = null, prev = null, result;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ d, example, quotes, mine })); } catch {} };
const read = id => id.startsWith('c-') ? d.company[id.slice(2)] : id.startsWith('t-') ? d.terms[id.slice(2)] || 'unknown' : d[id];

// ---- Drawing ----
// Only touch the page when something changed, and keep open sections open.
function put(el, html) {
  if (el.shown === html) return;
  const open = new Set([...el.querySelectorAll('details[open][data-k]')].map(x => x.dataset.k));
  el.innerHTML = el.shown = html;
  for (const x of el.querySelectorAll('details[data-k]')) if (open.has(x.dataset.k)) x.open = true;
}
const link = s => `<a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>`;
const sources = list => `<p class="fine">${list.length === 1 ? 'Source' : 'Sources'}: ${list.map(link).join(', ')}</p>`;
const sendable = s => s.say ? `<p class="message">${esc(s.say)}</p><button type="button" class="btn" data-copy="${esc(s.id)}">Copy this message</button>` : '';
const step = s => `<p>${esc(s.body)}</p>${sendable(s)}${sources(s.sources)}`;
const fold = (key, title, body) => `<details class="fold" data-k="${esc(key)}"><summary><span><b>${esc(title)}</b></span></summary>${body}</details>`;
const question = ([id, title, options], quote) => `<fieldset class="ask"><legend>${esc(title)}</legend><div class="chips">${options.map(([v, t]) => `<label><input type="radio" name="${id}" value="${v}"${read(id) === v ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>${quote ? `<q>${esc(quote)}</q>` : ''}</fieldset>`;

function drawQuestions() {
  for (const box of document.querySelectorAll('[data-group]')) put(box, QUESTIONS[box.dataset.group].map(q => question(q)).join(''));
  $('terms').innerHTML = E.TERMS.map(([k, t]) => question(['t-' + k, t, [['yes', 'Covered'], ['no', 'Missing'], ['unknown', 'Not checked']]], quotes[k])).join('');
  $('behaviour').innerHTML = BEHAVIOUR.map(([k, t]) => `<label class="tick"><input type="checkbox" data-b="${k}"${d.behaviour[k] ? ' checked' : ''}><span>${t}</span></label>`).join('');
  $('c-months').value = d.company.months;
  for (const box of document.querySelectorAll('[data-group]')) box.shown = null;
}

const stageHead = (s, value) => {
  const ahead = Math.max(0, s.paid - s.finished);
  const [cls, text] = !s.price ? ['none', 'No price yet'] : s.paid > s.price ? ['over', `${gbp(s.paid - s.price)} over the price`] : ahead ? ['over', `${gbp(ahead)} ahead`] : s.done >= 100 ? ['done', 'Finished'] : s.done > 0 ? ['none', 'Under way'] : ['none', 'Not started'];
  return `<span class="top"><b>${esc(s.name === 'Unnamed stage' ? (d.stages.length === 1 ? 'The whole job' : 'New stage') : s.name)}</b><b class="state ${cls}">${text}</b></span>${Drawing.bricks(s, value)}<span class="foot"><span>${s.price ? `${gbp(s.paid)} paid of ${gbp(s.price)}` : 'Open this to add a price'}</span>${s.price ? `<span>${Math.round(s.done)}% built</span>` : ''}</span>`;
};
function drawStages(open = -1) {
  $('stages').innerHTML = d.stages.map((s, i) => `<details class="card stage"${i === open ? ' open' : ''}><summary></summary><div class="edit">
<label class="lab wide">Stage name<input data-i="${i}" data-k="name" value="${esc(s.name)}" placeholder="For example, plastering" autocomplete="off"></label>
<label class="lab">Price £<input data-i="${i}" data-k="price" type="number" min="0" inputmode="decimal" value="${esc(s.price)}"></label>
<label class="lab">Paid so far £<input data-i="${i}" data-k="paid" type="number" min="0" inputmode="decimal" value="${esc(s.paid)}"></label>
<label class="lab wide">How much is built?<output>${esc(s.done)}%</output><input data-i="${i}" data-k="done" type="range" min="0" max="100" step="5" value="${esc(s.done)}"></label>
<details class="finish wide" data-finish="${i}"><summary><b>What does finished look like?</b></summary><div></div></details>
${Number(s.price) > 0 && Number(s.paid) >= Number(s.price) ? '' : `<details class="finish wide remind" data-remind="${i}"><summary><b>Remind me before I pay</b></summary><p>A reminder goes in your calendar at 9am the day before, with what you haven’t ticked yet.</p><label class="lab">When is the payment due?<input type="date"></label><button type="button" class="btn quiet" data-cal>Add to my calendar</button><p class="msg" role="status"></p><p class="fine">It leaves out the price, in case you share your calendar. If the date changes, delete the old one and add it again.</p></details>`}
<button type="button" class="link wide" data-del="${i}">Remove this stage</button></div></details>`).join('');
}

// The checklist for one stage. The name of the stage suggests the kind of work, and the person can change it.
function drawFinish(i) {
  const s = d.stages[i], box = $('stages').querySelector(`[data-finish="${i}"]>div`), kind = s.kind || Finished.kindOf(s.name), list = Finished.checklist(kind, d.nation), seen = s.seen || {};
  box.dataset.kind = kind;
  box.innerHTML = `<label class="lab">Kind of work<select data-i="${i}" data-k="kind"><option value="">Choose one</option>${Object.entries(Finished.KINDS).map(([k, x]) => `<option value="${k}"${k === kind ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>`
    + (list ? `<p>Tick what you have seen for yourself.</p>${list.look.map((t, n) => `<label class="tick"><input type="checkbox" data-seen="${n}"${seen[n] ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}
${list.ask.length ? `<h3>Paperwork</h3><ul class="dots">${list.ask.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}<button type="button" class="btn quiet" data-left>Copy a message about what is left</button>
<p class="fine">You can’t judge wiring, gas or structure by looking, so rely on the certificates and inspections for those. Finish standards are written for new homes, so treat them as a guide.</p>${list.sources.length ? sources(list.sources) : ''}` : '');
}

function drawProgress() {
  const left = ids => ids.filter(id => read(id) === 'unknown').length;
  const note = (id, text) => { $(id).querySelector('summary small').textContent = text; };
  const count = n => n ? `${n} not answered` : 'All answered';
  const builder = QUESTIONS.builder.map(q => q[0]).concat(d.trader === 'company' ? QUESTIONS.company.map(q => q[0]) : []);
  const agreement = ['contract'].concat(['messages', 'signed'].includes(d.contract) ? E.TERMS.map(t => 't-' + t[0]) : []);
  // "No, or not sure" is a full answer for extra work, so it is not counted as missing.
  note('g-job', count(left(['where']))); note('g-money', count(left(['timing', 'pay', 'materials'])));
  note('g-builder', count(left(builder))); note('g-agreement', count(left(agreement)));
  const ticked = Object.values(d.behaviour).filter(Boolean).length;
  note('g-so-far', ticked ? `${ticked} ticked` : 'Nothing ticked');
}

function draw() {
  result = E.assess(d);
  // Without a price there is no money result, but a serious answer still has to show.
  const r = result, m = r.money, empty = !m.price && !['high', 'medium'].includes(r.level);
  $('own').hidden = !example; $('own').textContent = mine ? 'Back to my job' : 'Check my job';
  $('carry-on').hidden = example || !d.at || empty;
  $('level').textContent = empty ? 'No result yet' : { high: 'High risk', medium: 'Some risk', low: 'Low risk so far', unsure: 'Not enough checked' }[r.level];
  $('reason').textContent = empty ? 'The price and what you have paid are needed first.' : r.headline;
  put($('house'), Drawing.house(m));

  const now = r.steps.filter(s => s.when === 'now');
  // "Keep paying only for finished stages" is a habit, not a task. Lead with something to do when there is one.
  if (now[0]?.id === 'stages') { const i = now.findIndex(s => s.say); if (i > 0) now.unshift(...now.splice(i, 1)); }
  const first = now[0];
  put($('first'), empty ? '<a class="next" href="#q-' + (d.at || 'price') + '"><span><b>' + (d.at ? 'Carry on with the questions' : 'Answer the questions') + '</b>One at a time, and you can skip any</span></a>'
    : first ? `<h2>Do this first</h2><a class="next" href="#advice"><span><b>${esc(first.title)}</b>${first.say ? 'There is a message you can copy' : 'See how'}</span></a>` : '');
  const n = l => r.signs.filter(s => s.level === l).length, real = n('high') + n('medium'), notes = n('note');
  $('signs-title').textContent = real ? plural(real, 'warning sign') : 'No warning signs so far';
  $('signs-sum').textContent = [n('high') && `${n('high')} serious`, n('medium') && `${n('medium')} medium`, notes && plural(notes, 'smaller point')].filter(Boolean).join(', ') || 'Based on what you entered';
  put($('signs'), r.signs.map(s => `<li class="${s.level}"><span class="tag">${{ high: 'Serious', medium: 'Medium', note: 'Smaller point' }[s.level]}</span><h3>${esc(s.title)}</h3><p>${esc(s.evidence)}</p><p class="fine">${esc(s.why)}</p></li>`).join('') || '<li>None in what you entered.</li>');
  $('unknown-title').textContent = plural(r.unknown.length, 'thing') + ' still to check'; $('unknown-fold').hidden = !r.unknown.length;
  put($('unknown'), r.unknown.map(u => `<li>${esc(u)}</li>`).join(''));

  const value = Drawing.brickValue(m.stages);
  $('brick-key').textContent = !m.price ? 'Add each stage, what it costs and what you have paid.' : `Each brick is ${gbp(value)}. ${m.stages.some(s => s.paid > s.finished) ? 'Striped bricks are paid for but not built.' : 'Solid bricks are built.'}${m.stages.length === 1 ? ' Split the job into stages for a closer answer, and to see what finished looks like.' : ''}`;
  $('again').hidden = example; $('again').textContent = d.at ? 'Carry on with the questions' : 'Go through my answers again';
  document.querySelectorAll('.stage>summary').forEach((el, i) => put(el, stageHead(m.stages[i], value)));

  $('company').hidden = d.trader !== 'company'; $('agreement').hidden = !['messages', 'signed'].includes(d.contract);
  $('checks-sum').textContent = r.unknown.length ? `${plural(r.unknown.length, 'thing')} still to check. More answers make the result more certain.` : 'Everything on the list has an answer.';
  drawProgress();

  put($('now-first'), first ? `<h2>${esc(first.title)}</h2>${step(first)}` : '');
  $('after').hidden = now.length < 2;
  put($('now'), now.slice(1).map(s => fold(s.id, s.title, step(s))).join(''));
  const c = r.contract;
  put($('know'), fold('contract', c.title, `<p>${esc(c.short)}</p><ul class="dots">${c.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p>${esc(c.not)}</p><p>${esc(c.example)}</p>${sources(c.sources)}`)
    + r.steps.filter(s => s.when === 'know').map(s => fold(s.id, s.title, step(s))).join('')
    + (now.some(s => s.id === 'write-it-down') ? '' : fold('record', 'A message that sums up your agreement', `<p>Fill in the blanks and change anything that does not match what you agreed.</p>${sendable({ id: 'record', say: r.message })}`)));
  $('attach-row').hidden = example;
  save();
}

// ---- Moving between tabs ----
const VIEWS = ['result', 'payments', 'checks', 'advice'];
function show(view, focus) {
  if (view.startsWith('q-') && !example) {
    document.body.dataset.view = 'survey'; survey.open(view.slice(2));
    if (focus) { scrollTo(0, 0); $('q-title').focus({ preventScroll: true }); }
    return;
  }
  if (!VIEWS.includes(view)) view = example && !mine ? 'start' : 'result';
  document.body.dataset.view = view;
  $('job').textContent = view === 'start' ? 'Builder check' : example ? 'Made-up example' : 'My job';
  for (const a of document.querySelectorAll('.tabs a')) a.hash === '#' + view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  if (focus) { scrollTo(0, 0); $(view).querySelector('h1').focus({ preventScroll: true }); }
}
function go(view) {
  try { if (location.hash !== '#' + view) history.pushState(null, '', '#' + view); } catch {}
  show(view, true);
}
addEventListener('popstate', () => show(location.hash.slice(1), true));
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (a) { e.preventDefault(); go(a.hash.slice(1)); }
});

// ---- The survey: one question per screen ----
const survey = Survey({ questions: QUESTIONS, behaviour: BEHAVIOUR, esc, go, job: () => d, read,
  write(id, value) { if (id.startsWith('c-')) d.company[id.slice(2)] = value; else d[id] = value; },
  changed() { redraw(); },
  place(id) { d.at = id; save(); },
  finished() { d.at = ''; draw(); go('result'); } });

// ---- Changing answers ----
let toastTimer;
function toast(text, undo) {
  $('live').textContent = ''; setTimeout(() => { $('live').textContent = text + (undo ? ' There’s an Undo button at the end of the page.' : ''); }, 100);
  $('toast-text').textContent = text; $('undo').hidden = !undo; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, undo ? 20000 : 5000);
}
const remember = () => { prev = { d: copy(d), example, quotes, mine }; };
function redraw(open) { drawQuestions(); drawStages(open); draw(); }
function load(next, isExample) {
  remember();
  if (!isExample) mine = null; else if (!example) mine = { d, quotes };
  d = next; example = isExample; quotes = {}; $('found').textContent = '';
  redraw(isExample ? -1 : 0); $('menu').close(); if (!isExample && (!prev.example || prev.mine)) toast('Started a new survey.', true);
  else if (mine) toast('Showing an example. Your own job is safe.');
}
const startOwn = () => { load(blank(), false); go('q-price'); };
$('begin').addEventListener('click', startOwn);
$('see-example').addEventListener('click', () => { load(copy(EXAMPLES.ahead), true); go('result'); });
$('again').addEventListener('click', () => { $('menu').close(); go('q-' + (d.at || 'price')); });
$('carry-on').addEventListener('click', () => go('q-' + d.at));
function backToMine() { ({ d, quotes } = mine); mine = null; example = false; redraw(); go('result'); }
$('own').addEventListener('click', () => mine ? backToMine() : startOwn());
// A new survey replaces the saved job, so it takes a second tap when there is one.
let sure = false;
const askAgain = on => { sure = on; $('clear').textContent = on ? 'This replaces your job. Tap again to start' : 'Start a new survey'; };
$('clear').addEventListener('click', () => {
  if (!sure && hasJob()) return askAgain(true);
  askAgain(false); startOwn();
});
$('menu').addEventListener('close', () => askAgain(false));
document.querySelectorAll('[data-ex]').forEach(b => b.addEventListener('click', () => { load(copy(EXAMPLES[b.dataset.ex]), true); go('result'); }));
// ---- Moving a job to another phone, as a file ----
const saved = () => example ? mine : { d, quotes };
const hasJob = () => !!saved()?.d.stages.some(s => Number(s.price) || s.name) || !!saved()?.d.at;
let opened = null;
const copyNote = (text, job = null) => { $('copy-msg').textContent = text; opened = job; $('use-copy').hidden = !job; };
function download(file) {
  const a = document.createElement('a'), url = URL.createObjectURL(file);
  a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
$('save-copy').addEventListener('click', async () => {
  const { d: job, quotes: words } = saved(), name = `builder-check-${new Date().toISOString().slice(0, 10)}.txt`;
  const file = new File([JobCopy.write(job, words)], name, { type: 'text/plain' });
  // Phones open their share sheet, so the copy can go to Files, AirDrop or a message. Computers download it.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return copyNote('Open that file from this menu on the other phone.'); }
    catch (x) { if (x.name === 'AbortError') return; }
  }
  download(file); copyNote(`Saved as ${name}. It holds your answers, so only share it with people you trust.`);
});
function useCopy({ job, quotes: words }) { load(job, false); quotes = words; redraw(); toast('Opened your saved copy.', true); go('result'); }
$('open-copy').addEventListener('click', () => { copyNote(''); $('copy-file').click(); });
$('copy-file').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try {
    if (file.size > JobCopy.MAX_BYTES) throw Error('That isn’t a saved builder check.');
    const found = JobCopy.read(await file.text(), { blank, terms: E.TERMS.map(t => t[0]), behaviour: BEHAVIOUR.map(b => b[0]), kinds: Object.keys(Finished.KINDS), choices: Object.fromEntries(Object.values(QUESTIONS).flat().map(q => [q[0], q[2].map(o => o[0])])) });
    if (hasJob()) { copyNote('You already have a job here. Opening this copy replaces it.', found); $('use-copy').focus(); } else useCopy(found);
  } catch (x) { copyNote(x.message); }
});
$('use-copy').addEventListener('click', () => { if (opened) useCopy(opened); });
$('menu').addEventListener('close', () => copyNote(''));

$('undo').addEventListener('click', () => { if (!prev) return; ({ d, example, quotes, mine } = prev); prev = null; $('toast').hidden = true; redraw(); if (document.body.dataset.view === 'survey') go('result'); });
$('open-menu').addEventListener('click', () => { $('save-copy').hidden = !hasJob(); $('menu').showModal(); });
$('close-menu').addEventListener('click', () => $('menu').close());
$('menu').addEventListener('click', e => { if (e.target === $('menu')) $('menu').close(); });

$('form').addEventListener('submit', e => e.preventDefault());
$('form').addEventListener('input', e => {
  const t = e.target, id = t.name || t.id;
  if (t.dataset.b) d.behaviour[t.dataset.b] = t.checked;
  else if (id.startsWith('t-')) { d.terms[id.slice(2)] = t.value; delete quotes[id.slice(2)]; t.closest('.ask').querySelector('q')?.remove(); }
  else if (id.startsWith('c-')) { d.company[id.slice(2)] = t.value; if (id === 'c-closed') delete d.company.closedDetail; }
  else if (id in d) d[id] = t.value;
  else return;
  draw();
});
$('stages').addEventListener('input', e => {
  if (e.target.closest('[data-remind]')) return;
  const { i, k, seen } = e.target.dataset;
  if (seen) { const s = d.stages[e.target.closest('[data-finish]').dataset.finish]; s.seen = { ...s.seen, [seen]: e.target.checked }; save(); return; }
  const s = d.stages[i]; s[k] = e.target.value;
  if (k === 'kind') { s.seen = {}; drawFinish(i); $('stages').querySelector(`[data-finish="${i}"] select`).focus(); }
  if (k === 'name' && !s.kind) { const box = $('stages').querySelector(`[data-finish="${i}"]>div`); if (box.innerHTML && box.dataset.kind !== Finished.kindOf(s.name)) { s.seen = {}; drawFinish(i); } }
  if (k === 'done') e.target.parentNode.querySelector('output').textContent = e.target.value + '%';
  draw();
});
$('add').addEventListener('click', () => {
  d.stages.push(stage('', '', '', 0)); drawStages(d.stages.length - 1); draw();
  $('stages').lastElementChild.querySelector('input').focus();
});
$('stages').addEventListener('toggle', e => { if (e.target.dataset?.finish && e.target.open) drawFinish(e.target.dataset.finish); }, true);
$('stages').addEventListener('click', async e => {
  const cal = e.target.closest('[data-cal]');
  if (cal) {
    const box = cal.closest('[data-remind]'), s = d.stages[box.dataset.remind], input = box.querySelector('input'), at = Remind.when(input.value), msg = box.querySelector('.msg');
    if (!at) { msg.textContent = input.value ? 'That’s too soon for a reminder. Look at the work before you pay.' : 'Choose the date first.'; return input.focus(); }
    const list = Finished.checklist(s.kind || Finished.kindOf(s.name) || 'other', d.nation), points = list.look.filter((_, n) => !s.seen?.[n]);
    download(new File([Remind.file({ name: s.name.trim(), at, points, link: location.origin + '/check' })], 'payment-reminder.ics', { type: 'text/calendar' }));
    msg.textContent = `Now open the file, payment-reminder.ics, to add it. It will remind you on ${at.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} at 9am.`; return;
  }
  const left = e.target.closest('[data-left]');
  if (left) {
    const s = d.stages[left.closest('[data-finish]').dataset.finish], list = Finished.checklist(s.kind || Finished.kindOf(s.name), d.nation), points = list.look.filter((_, n) => !s.seen?.[n]);
    if (!points.length) return toast('You have ticked everything, so nothing is left to ask about.');
    try { await navigator.clipboard.writeText(Finished.message(s.name, points)); toast('Copied. Check it before you send it.'); } catch { toast('Copying is not allowed here.'); }
    return;
  }
  const b = e.target.closest('[data-del]'); if (!b) return;
  remember(); d.stages.splice(+b.dataset.del, 1); if (!d.stages.length) d.stages = blank().stages;
  drawStages(); draw(); toast('Stage removed.', true); $('add').focus();
});
$('advice').addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  const text = b.previousElementSibling;
  try { await navigator.clipboard.writeText(text.textContent); toast('Copied. Fill in any blanks before you send it.'); }
  catch { getSelection().selectAllChildren(text); toast('Selected. Now copy it.'); }
});

// ---- Things that need the server. If it is missing or switched off, the check still works. ----
async function call(path, method = 'GET', body) {
  const r = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(j.error || 'That did not work. Try again later.');
  return j;
}
function enableLookup() {
  $('lookup').hidden = false; $('manual').textContent = 'Or fill these in yourself.';
  $('find').addEventListener('click', async () => {
    $('found').textContent = 'Looking…';
    try {
      const list = await call('/api/search?q=' + encodeURIComponent($('q').value));
      $('found').textContent = list.length ? '' : 'No company found.';
      for (const c of list) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn quiet'; b.textContent = `${c.name} (${c.number}) ${c.address}`;
        b.addEventListener('click', async () => {
          const forDeal = d; $('found').textContent = 'Checking the record…';
          try { const f = await call('/api/company?number=' + encodeURIComponent(c.number)); if (d !== forDeal) return; d.company = f; drawQuestions(); draw(); $('found').textContent = `Filled in from ${f.name}. Check it is the right company.`; }
          catch (x) { $('found').textContent = x.message; }
        });
        $('found').append(b);
      }
    } catch (x) { $('found').textContent = x.message; }
  });
}
$('cform').addEventListener('submit', async e => {
  e.preventDefault();
  const kind = $('cform').elements.kind.value, body = $('body').value.trim();
  if (!body) { $('cmsg').textContent = 'Write a comment first.'; return; }
  $('send').disabled = true; $('cmsg').textContent = 'Sending…';
  try {
    const about = !example && $('attach').checked ? { level: result.level, signs: result.signs.map(s => s.id) } : null;
    const c = await call('/api/comments', 'POST', { kind, body, about, website: $('website').value });
    Mine.add(c.id, { kind, body, token: c.token }); $('body').value = ''; $('cmsg').textContent = 'Thank you. It will appear on the ideas page once it has been checked.';
  } catch (x) { $('cmsg').textContent = x.message; } finally { $('send').disabled = false; }
});
$('wipe').addEventListener('click', () => Mine.wipeSheet((name, html) => { const m = $('menu'); m.querySelectorAll(':scope > :not(.row)').forEach(x => x.hidden = true); $('menu-title').textContent = name; const box = document.createElement('div'); box.innerHTML = html; m.append(box); m.addEventListener('close', () => location.reload(), { once: true }); }));
call('/api/features').then(f => { if (f.lookup) enableLookup(); $('comments').hidden = $('to-board').hidden = !f.comments; if (f.comments) Mine.badge(); }).catch(() => {});

// ---- Installing. Android offers a prompt. On iPhone the person adds it from the Share menu. ----
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
let ask = null;
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; $('install').hidden = false; $('add-home').hidden = false; });
$('add-home').addEventListener('click', async () => { if (!ask) return; const p = ask; ask = null; p.prompt(); await p.userChoice; $('install').hidden = true; });
addEventListener('appinstalled', () => { $('install').hidden = true; });
if (!installed && /iPhone|iPad|iPod/.test(navigator.userAgent)) { $('install').hidden = false; $('ios').hidden = false; }

// Lets another script fill in the agreement points, such as a contract reader. Each answer needs the words it came from.
window.BuilderCheck = {
  job: () => d,
  setTerms(found) { quotes = {}; for (const [k, x] of Object.entries(found)) { d.terms[k] = x.value; if (x.quote) quotes[k] = x.quote; } drawQuestions(); draw(); }
};

// ---- Start ----
let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch {}
if (s && s.d) {
  const whole = j => { const b = blank(); return { ...b, ...j, company: { ...b.company, ...j.company } }; };
  // Reopening always goes back to the person's own job when there is one.
  if (s.example && s.mine) s = { d: s.mine.d, quotes: s.mine.quotes, example: false };
  d = whole(s.d); example = !!s.example; quotes = s.quotes || {};
}
redraw(d.stages.length === 1 && !d.stages[0].price ? 0 : -1);
$('start-house').innerHTML = Drawing.house(E.money(EXAMPLES.ahead), 's');
show(location.hash.slice(1));
}
