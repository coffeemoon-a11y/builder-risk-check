// Small helpers shared by the server files.
export const json = (body, status = 200, extra = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra } });
export const fail = (status, error) => Object.assign(new Error(error), { status });
export const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
export const same = async (a, b) => (await sha(a)) === (await sha(b)); // comparing hashes gives nothing away through timing

// must: refuse everyone if the limit isn't set up, rather than let everyone through.
export async function limit(binding, request, must = false) {
  if (!binding) { if (must) throw fail(503, 'The moderator page isn’t set up yet'); return; }
  const { success } = await binding.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' });
  if (!success) throw fail(429, 'Too many tries. Wait a minute and try again.');
}
const MAX = 8000;
export async function readJson(request) {
  if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) throw fail(415, 'Send JSON');
  const long = () => fail(413, 'That is too long'); if (Number(request.headers.get('Content-Length')) > MAX) throw long();
  // Read in pieces and stop early, in case the stated length is missing or untrue.
  const parts = []; let size = 0;
  if (request.body) for await (const p of request.body) { size += p.length; if (size > MAX) throw long(); parts.push(p); }
  const text = await new Blob(parts).text();
  let v; try { v = JSON.parse(text); } catch { throw fail(400, 'That is not valid JSON'); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw fail(400, 'That is not valid');
  return v;
}
