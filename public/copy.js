// Save a job as a file and open it again, on this phone or another one. Nothing goes through a server.
// A file can come from anywhere, so opening one keeps only answers the app knows and drops everything else.
const JobCopy = (() => {
  const APP = 'builder-risk-check', MAX_BYTES = 200000, MAX_STAGES = 40;
  const write = (job, quotes) => JSON.stringify({ app: APP, version: 1, job, quotes }, null, 1);
  const isObject = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const text = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
  const amount = v => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN; return Number.isFinite(n) && n >= 0 && n <= 1e9 ? String(n) : ''; };
  const own = (o, k) => isObject(o) && Object.hasOwn(o, k) ? o[k] : undefined;

  // rules: blank() gives an empty job, choices maps a question to its allowed answers, and the rest are lists of known keys.
  function read(raw, rules) {
    let file;
    try { file = raw.length <= MAX_BYTES ? JSON.parse(raw) : null; } catch { file = null; }
    if (!isObject(file) || file.app !== APP || !isObject(file.job)) throw Error('That isn’t a saved builder check.');
    if (file.version !== 1) throw Error('That copy was made by a newer version. Update this page, then try again.');
    const from = file.job, job = rules.blank(), quotes = {};
    const allowed = (id, v) => (rules.choices[id] || []).includes(v);
    for (const id of Object.keys(rules.choices)) {
      const inCompany = id.startsWith('c-'), key = inCompany ? id.slice(2) : id, v = own(inCompany ? own(from, 'company') : from, key);
      if (allowed(id, v)) (inCompany ? job.company : job)[key] = v;
    }
    job.company.months = amount(own(own(from, 'company'), 'months'));
    for (const k of rules.behaviour) if (own(own(from, 'behaviour'), k) === true) job.behaviour[k] = true;
    for (const k of rules.terms) {
      const v = own(own(from, 'terms'), k), q = own(own(file, 'quotes'), k);
      if (['yes', 'no', 'unknown'].includes(v)) job.terms[k] = v;
      if (typeof q === 'string') quotes[k] = q.slice(0, 400);
    }
    const stages = (Array.isArray(from.stages) ? from.stages : []).filter(isObject).slice(0, MAX_STAGES).map(s => {
      const seen = {};
      for (let n = 0; n < 12; n++) if (own(own(s, 'seen'), String(n)) === true) seen[n] = true;
      const kind = rules.kinds.includes(own(s, 'kind')) ? s.kind : '';
      return { name: text(own(s, 'name'), 80), price: amount(own(s, 'price')), paid: amount(own(s, 'paid')), done: Math.min(100, Number(amount(own(s, 'done'))) || 0), ...(kind ? { kind } : {}), ...(Object.keys(seen).length ? { seen } : {}) };
    });
    if (stages.length) job.stages = stages;
    const at = own(from, 'at');
    if (typeof at === 'string' && /^[a-z-]{1,20}$/.test(at)) job.at = at;
    return { job, quotes };
  }
  return { write, read, MAX_BYTES };
})();
if (typeof module === 'object') module.exports = JobCopy;
