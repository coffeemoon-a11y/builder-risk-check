// The work plan, and how it travels. The whole plan is packed into the part of a link after the #,
// which browsers keep to themselves and never send to a server. So sharing needs no account and we store nothing.
// A link can come from anyone, so reading one keeps only what the app knows and drops the rest.
const Share = (() => {
  const money = typeof Costs === 'object' ? Costs : require('./costs.js');
  const MAX_ITEMS = 80, MAX_PICTURES = 4, MAX_TEXT = 400, MAX_PACKED = 60000, MAX_RAW = 200000;
  const BY = ['first', 'fit'], ANSWERS = ['ok', 'cost', 'other', 'talk'];
  const isObject = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const text = (v, max = MAX_TEXT) => typeof v === 'string' ? v.slice(0, max) : '';
  const day = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) ? v : '';
  const id = v => typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v) ? v : '';
  // Finds contact details, so people can be warned before they send them.
  const contact = s => [[/\S+@\S+\.\S+/, 'an email address'], [/(?:\+?\d[\s-]?){10,}/, 'a phone number'], [/\b[a-z]{1,2}\d[a-z\d]? ?\d[a-z]{2}\b/i, 'a postcode']].filter(([r]) => r.test(s)).map(([, t]) => t).join(' and ');
  const time = v => Number.isSafeInteger(v) && v > 0 ? v : 0;
  const newId = (n = 10) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join('');

  // What was asked for, in short. An answer keeps a copy, so changing the choice later shows that the answer is out of date.
  function mark(i) {
    let h = 5381; for (const ch of [i.room, i.c, i.t, i.o, i.n, ...(i.ph ? [i.ph] : [])].join('\u0001')) h = (h * 33 ^ ch.codePointAt(0)) >>> 0;
    return h.toString(36);
  }

  function cleanReply(r, choice, choices) {
    if (!isObject(r)) return null;
    const out = { s: ANSWERS.includes(r.s) ? r.s : '', n: text(r.n), d: day(r.d), m: id(r.m) };
    if (out.s === 'cost') out.p = money.money(r.p);
    if (r.s === 'other' && Object.hasOwn(choices[choice]?.o || {}, String(r.o))) out.o = r.o;
    if (r.yes === true && out.s === 'cost') out.yes = true; // the homeowner accepted the extra cost
    return out.s || out.d || out.n ? out : null;
  }
  function cleanPlan(v, choices) {
    if (!isObject(v) || v.v !== 1 || !id(v.id) || !Array.isArray(v.items)) throw Error('That isn’t a work plan.');
    const seen = new Set(), items = []; let pictures = 0;
    for (const i of v.items.slice(0, MAX_ITEMS)) {
      if (!isObject(i) || !id(i.id) || seen.has(i.id)) continue;
      const known = Object.hasOwn(choices, String(i.c)), c = known ? i.c : '', ph = money.jpeg(i.ph) && pictures < MAX_PICTURES ? i.ph : ''; // the homeowner's own picture
      const item = { id: i.id, room: text(i.room, 40) || 'Other', c, t: c ? '' : text(i.t, 80), o: c ? (i.o === 'ask' || i.o === 'own' && ph || Object.hasOwn(choices[c].o, String(i.o)) ? i.o : '') : '', n: text(i.n), by: c ? choices[c].by : BY.includes(i.by) ? i.by : 'fit' };
      if (!c && !item.t) continue;
      if (ph) { item.ph = ph; pictures++; }
      const r = cleanReply(i.r, c, choices); if (r) item.r = r;
      seen.add(i.id); items.push(item);
    }
    return { v: 1, id: v.id, ver: Number.isInteger(v.ver) && v.ver > 0 && v.ver < 1e6 ? v.ver : 0, heard: time(v.heard), name: text(v.name, 60), now: ['first', 'fit', 'late'].includes(v.now) ? v.now : 'first', items, quote: money.money(v.quote), costs: money.clean(v.costs, id) };
  }
  function cleanAnswers(v, choices, plan) {
    if (!isObject(v) || v.v !== 1 || !id(v.plan) || !isObject(v.r)) throw Error('That isn’t a builder’s answer.');
    const r = {};
    for (const [k, x] of Object.entries(v.r).slice(0, MAX_ITEMS)) {
      const item = plan?.items.find(i => i.id === k), c = cleanReply(x, item?.c, choices);
      if (id(k) && (!plan || item) && c) { delete c.yes; r[k] = c; }
    }
    const at = time(v.at) > Date.now() + 864e5 ? 0 : time(v.at); // a date far ahead would make every later answer look old
    return { plan: v.plan, at, r, costs: money.clean(v.costs, id) };
  }

  const to64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const from64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function through(bytes, stream, max) {
    const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; n += value.length; if (n > max) { reader.cancel().catch(() => {}); throw Error('Too long'); } parts.push(value); }
    return new Uint8Array(await new Blob(parts).arrayBuffer());
  }
  async function pack(v) {
    const raw = new TextEncoder().encode(JSON.stringify(v));
    return typeof CompressionStream === 'function' ? '1' + to64(await through(raw, new CompressionStream('deflate-raw'), Infinity)) : '0' + to64(raw);
  }
  async function unpack(s) {
    try {
      if (s.length > MAX_PACKED) throw 0;
      const b = from64(s.slice(1)), raw = s[0] === '1' ? await through(b, new DecompressionStream('deflate-raw'), MAX_RAW) : s[0] === '0' ? b : null;
      return JSON.parse(new TextDecoder().decode(raw));
    } catch { throw Error('That link is damaged or incomplete. Ask for it to be sent again.'); }
  }
  // Finds the packed part in a whole message, so people can paste everything they were sent.
  const find = s => { const m = String(s).match(/#(plan|answer)=([\w-]+)/); return m && { kind: m[1], data: m[2] }; };

  // Puts a builder's answers into the homeowner's plan. Returns how many were new.
  function merge(plan, answers) {
    if (answers.plan !== plan.id) throw Error('Those answers are for a different plan.');
    if (answers.at && answers.at <= plan.heard) return 0; // an old message opened again must not undo what was agreed since
    plan.heard = Math.max(plan.heard || 0, answers.at || 0);
    let n = 0;
    for (const i of plan.items) {
      const r = answers.r[i.id]; if (!r) continue;
      const same = i.r && ['s', 'n', 'd', 'm', 'o', 'p'].every(k => (i.r[k] || '') === (r[k] || ''));
      if (!same) { i.r = r; n++; }
    }
    return n + money.merge(plan.costs, answers.costs || []);
  }
  // Where a choice stands. Only 'agreed' means both people said yes to the same thing.
  function state(i) {
    if (i.r?.s && i.r.m !== mark(i)) return i.c && !i.o ? 'open' : 'changed';
    if (i.r?.s === 'ok') return i.o === 'ask' || (i.c && !i.o) ? 'open' : 'agreed';
    if (i.r?.s === 'cost') return i.r.yes ? 'agreed' : 'cost';
    if (i.r?.s === 'other' || i.r?.s === 'talk') return i.r.s;
    return i.c && !i.o ? 'open' : 'waiting';
  }
  // Extra costs that came from choices, for the running total.
  const extras = p => p.items.filter(i => i.r?.p && ['cost', 'agreed'].includes(state(i))).map(i => ({ i, p: i.r.p, yes: state(i) === 'agreed' }));
  const sums = p => money.work(p.costs, p.quote, extras(p));
  return { contact, extras, sums, mark, state, merge, pack, unpack, find, cleanPlan, cleanAnswers, newId, MAX_ITEMS, MAX_PICTURES, MAX_TEXT };
})();
if (typeof module === 'object') module.exports = Share;
