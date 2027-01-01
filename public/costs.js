// Extra costs: what might turn up, what was found, and what the bill should come to.
// Kept apart from the screens so the sums can be tested. Money is in pounds.
const Costs = (() => {
  const MAX = 60, MAX_PHOTO = 9000;
  // Common examples to talk about before work starts. Which ones apply is for the builder to say.
  const MIGHT = {
    Roof: [['Rotten boards under the roof covering', 'sheet'], ['Rotten roof timbers', 'metre'], ['Worn lead or flashing', 'metre']],
    Bathroom: [['Rotten floor under the bath or shower', 'sheet'], ['Walls that crumble when the tiles come off', 'wall'], ['Old pipes that need replacing', 'metre']],
    Kitchen: [['Old wiring that can’t be added to', 'job'], ['Uneven floor that needs levelling', 'room'], ['Walls that need new plaster', 'wall']],
    Any: [['Damp or rot behind a wall or floor', 'job'], ['Materials that contain asbestos', 'job']]
  };
  const jpeg = v => typeof v === 'string' && v.length <= MAX_PHOTO && /^\/9j\/(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(v); // small photos only, nothing but a JPEG, and always possible to decode
  const round = n => Math.round(n * 100) / 100;
  const money = v => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.replace(/[£,\s]/g, '')) : NaN; return Number.isFinite(n) && n >= 0 && n <= 1e6 ? round(n) : ''; };
  const pounds = n => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const total = x => round(x.p * x.q);

  // A decision keeps a copy of what it was about. If the price or amount changes later, it needs deciding again.
  function mark(x) { let h = 5381; for (const ch of [x.k, x.w, x.per, x.p, x.q || 0].join('\u0001')) h = (h * 33 ^ ch.codePointAt(0)) >>> 0; return h.toString(36); }

  function clean(v, id) {
    const text = (t, n) => typeof t === 'string' ? t.slice(0, n) : '', out = [], seen = new Set();
    for (const x of (Array.isArray(v) ? v : []).slice(0, MAX)) {
      if (!x || typeof x !== 'object' || !id(x.id) || seen.has(x.id) || !['might', 'found'].includes(x.k) || !text(x.w, 80)) continue;
      const y = { id: x.id, k: x.k, w: text(x.w, 80), per: text(x.per, 20) || 'job', p: money(x.p), n: text(x.n, 300), s: ['yes', 'no', 'ask'].includes(x.s) ? x.s : '', a: text(x.a, 300), m: id(x.m) };
      if (x.k === 'might') y.cap = Math.min(999, Math.floor(money(x.cap) || 0));
      else {
        y.q = Math.min(9999, money(x.q) || 0); if (y.p === '' || !y.q) continue;
        y.from = id(x.from);
        if (jpeg(x.ph)) y.ph = x.ph;
      }
      seen.add(x.id); out.push(y);
    }
    return out;
  }

  // Where each one stands, and the sums. 'within' means it is covered by a price and a limit agreed earlier.
  // choices: extra costs that came from a choice, as { p, yes }.
  function work(list, quote, choices = []) {
    const at = {}, used = {}; let agreed = 0, pending = 0;
    for (const c of choices) if (c.yes) agreed += c.p; else pending += c.p;
    for (const x of list) {
      const fresh = x.s && x.m === mark(x);
      if (x.k === 'might') { at[x.id] = x.p === '' ? 'noprice' : fresh ? x.s : 'decide'; continue; }
      if (fresh && x.s !== 'ask') at[x.id] = x.s;
      else {
        const f = list.find(y => y.k === 'might' && y.id === x.from), so = (used[x.from] || 0) + x.q;
        const covered = f && f.s === 'yes' && f.m === mark(f) && f.cap > 0 && x.p === f.p && x.per === f.per && so <= f.cap;
        at[x.id] = fresh ? 'ask' : covered ? 'within' : 'decide';
      }
      if (['yes', 'within'].includes(at[x.id])) { agreed += total(x); if (x.from) used[x.from] = (used[x.from] || 0) + x.q; }
      else if (at[x.id] !== 'no') pending += total(x);
    }
    const q = money(quote);
    return { at, agreed: round(agreed), pending: round(pending), quote: q, expect: q === '' ? '' : round(q + agreed) };
  }

  // Takes what the builder sent. Only the homeowner's own copy can say yes, so any decision in it is dropped.
  function merge(list, sent) {
    let n = 0;
    for (const x of sent) {
      const old = list.find(y => y.id === x.id && y.k === x.k);
      if (old) {
        const was = JSON.stringify([old.p, old.n, old.q, old.ph]);
        old.p = x.p; old.n = x.n; if (x.k === 'found') { old.q = x.q; old.w = x.w; old.per = x.per; if (x.ph) old.ph = x.ph; }
        if (JSON.stringify([old.p, old.n, old.q, old.ph]) !== was) n++;
      } else if (list.length < MAX) { const y = { ...x, s: '', a: '', m: '' }; if (y.k === 'might') y.cap = 0; list.push(y); n++; }
    }
    return n;
  }
  const decide = (x, s, a = '') => { x.s = s; x.a = a; x.m = mark(x); };
  return { MIGHT, MAX, MAX_PHOTO, jpeg, money, pounds, total, mark, clean, work, merge, decide };
})();
if (typeof module === 'object') module.exports = Costs;
