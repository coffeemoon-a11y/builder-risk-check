// Turns Companies House records into the few facts the rules use.
// API reference: https://developer-specs.company-information.service.gov.uk/companies-house-public-data-api/reference
const API = 'https://api.company-information.service.gov.uk';
const INSOLVENT = ['liquidation', 'receivership', 'administration', 'voluntary-arrangement', 'insolvency-proceedings'];

// The key is the username and the password is blank.
function client(key, fetchFn = fetch) {
  return async path => {
    const r = await fetchFn(API + path, { headers: { Authorization: 'Basic ' + btoa(key + ':') }, signal: AbortSignal.timeout(10000) });
    if (r.status === 404) return null;
    if (!r.ok) throw Object.assign(new Error(r.status === 401 ? 'Companies House rejected the API key' : r.status === 429 ? 'Too many lookups, try again in five minutes' : 'Companies House returned ' + r.status), { status: r.status });
    return r.json();
  };
}

const monthsSince = (iso, now) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.max(0, (now.getFullYear() - y) * 12 + now.getMonth() + 1 - m - (now.getDate() < d ? 1 : 0));
};

async function search(get, name) {
  const r = await get('/search/companies?items_per_page=8&q=' + encodeURIComponent(name));
  return ((r && r.items) || []).map(c => ({ number: c.company_number, name: c.title, status: c.company_status, address: c.address_snippet || '' }));
}

async function facts(get, number, now = new Date()) {
  const id = encodeURIComponent(number), p = await get('/company/' + id);
  if (!p) return null;
  const officers = ((await get('/company/' + id + '/officers?items_per_page=35')) || {}).items || [];
  const directors = officers.filter(o => /director/.test(o.officer_role || '') && !o.resigned_on);

  const failed = new Map();
  let checked = 0, complete = directors.length > 0;
  for (const d of directors.slice(0, 5)) {
    const link = d.links && d.links.officer && d.links.officer.appointments;
    if (!link) { complete = false; continue; }
    const r = await get(link + '?items_per_page=50');
    if (!r) { complete = false; continue; }
    checked++;
    if ((r.total_results || 0) > (r.items || []).length) complete = false;
    for (const a of r.items || []) {
      const c = a.appointed_to || {};
      if (c.company_number !== p.company_number && INSOLVENT.includes(c.company_status)) failed.set(c.company_number, c.company_name);
    }
  }
  if (directors.length > 5) complete = false;

  const status = p.company_status;
  const overdue = !!((p.accounts && p.accounts.overdue) || (p.confirmation_statement && p.confirmation_statement.overdue));
  return {
    name: p.company_name, number: p.company_number,
    status: INSOLVENT.includes(status) ? 'insolvent' : ['dissolved', 'converted-closed', 'removed', 'closed'].includes(status) ? 'dissolved' : status === 'active' ? 'active' : 'unknown',
    months: p.date_of_creation ? monthsSince(p.date_of_creation, now) : '',
    overdue: overdue ? 'yes' : 'no',
    // "no" only when every director's full list was read. A dissolved company is not counted as a failure,
    // because many are closed for ordinary reasons.
    closed: failed.size ? 'yes' : complete ? 'no' : 'unknown',
    closedDetail: failed.size ? `${failed.size} other ${failed.size === 1 ? 'company' : 'companies'} in an insolvency process: ${[...failed.values()].slice(0, 4).join(', ')}.` : '',
    directorsChecked: checked
  };
}
export { client, search, facts };
