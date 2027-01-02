// The comments and votes this phone has made, and whether anything has happened to them since.
// There are no accounts, so the news waits here until the person opens the app again.
const Mine = (() => {
  const KEY = 'builder-risk-comments-1', VOTES = 'feedback-votes-1', VOTER = 'feedback-voter-1';
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  async function call(path, method = 'GET', body) {
    const r = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.error || 'That did not work. Try again later.');
    return j;
  }
  const all = () => get(KEY, {}), save = o => set(KEY, o);
  const add = (id, c) => save({ ...all(), [id]: { ...c, at: Date.now() } }), drop = id => { const o = all(); delete o[id]; save(o); };
  // The parts worth telling someone about, in one line, so a change is easy to spot.
  const sign = x => x.status === 'pending' ? 'pending' : [x.status, x.reason, x.topic, x.stage, x.solution, x.note, x.replies].join('|');
  async function news() {
    const mine = all(), list = Object.entries(mine).filter(([, c]) => c.token).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 30).map(([id, c]) => ({ id, token: c.token }));
    if (!list.length) return [];
    return (await call('/api/mine', 'POST', { list })).map(x => ({ ...x, body: mine[x.id].body, kind: mine[x.id].kind, isNew: (mine[x.id].seen || 'pending') !== sign(x) }));
  }
  const seen = list => { const o = all(); for (const x of list) if (o[x.id]) o[x.id].seen = sign(x); save(o); };
  const voter = () => { let v = get(VOTER, ''); if (!v) { v = crypto.randomUUID(); set(VOTER, v); } return v; };
  const voted = () => get(VOTES, {});
  async function vote(target, v, fix) { const r = await call('/api/vote', 'POST', { target, v, fix, voter: voter() }), o = voted(), k = target + (fix ? ':fix' : ''); if (v) o[k] = v; else delete o[k]; set(VOTES, o); return r; }
  // Adds a small mark to every link to the board when there is news.
  const badge = () => { if (Object.keys(all()).length) news().then(l => { const n = l.filter(x => x.isNew).length; for (const a of document.querySelectorAll('[data-news]')) a.dataset.news = n || ''; document.body.classList.toggle('has-news', n > 0); }).catch(() => {}); };
  // Clears everything this site keeps on the device: plans, answers, the payment check, votes and the offline copy.
  function wipeSheet(sheet) {
    const n = Object.values(all()).filter(c => c.token).length;
    sheet('Delete everything on this device?', `<p>This clears your plans, answers and payment check from this device. It can’t be undone. Links you’ve already sent still work.</p>${n ? '<p><b>Your comments on the ideas board stay there.</b> To remove them too, delete them on the board first.</p>' : ''}<button type="button" class="btn" id="wipe-go">Delete everything</button>`);
    document.getElementById('wipe-go').addEventListener('click', async () => { try { localStorage.clear(); sessionStorage.clear(); for (const k of await caches.keys()) await caches.delete(k); for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch {} location.replace('/'); });
  }
  return { wipeSheet, call, all, add, drop, news, seen, vote, voted, badge };
})();
