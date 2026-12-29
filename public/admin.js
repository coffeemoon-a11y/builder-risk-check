{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let key = '';
async function call(path, method = 'GET', body) {
  const r = await fetch(path, { method, headers: { Authorization: 'Bearer ' + key, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }), j = await r.json();
  if (!r.ok) throw Error(j.error);
  return j;
}
async function draw() {
  const { comments, suggestions } = await call('/api/admin/comments');
  $('sugg').innerHTML = suggestions.map(s => `<li>${s.urgent ? '<b>Read first.</b> ' : ''}${esc(s.text)}</li>`).join('') || '<li>None yet. A sign needs 10 opinions before it is mentioned.</li>';
  $('list').innerHTML = comments.map(c => `<li><p class="small">${esc({ pending: 'Waiting', public: 'Public', hidden: 'Hidden' }[c.status])}, ${esc(c.kind)}, ${esc(c.created)}${c.level ? ', result: ' + esc(c.level) : ''}</p>${c.flags.length ? `<p><b>Look closely:</b> ${esc(c.flags.join(', '))}</p>` : ''}<p class="said">${esc(c.body)}</p><div class="row">${c.status === 'public' ? '' : `<button type="button" class="go" data-id="${esc(c.id)}" data-do="public">Approve</button>`}${c.status === 'hidden' ? '' : `<button type="button" data-id="${esc(c.id)}" data-do="hidden">Hide</button>`}<button type="button" data-id="${esc(c.id)}" data-do="delete">Delete</button></div></li>`).join('') || '<li>No comments yet.</li>';
}
$('login').addEventListener('submit', async e => { e.preventDefault(); key = $('key').value.trim(); $('msg').textContent = ''; try { await draw(); $('key').value = ''; $('login').hidden = true; } catch (x) { $('msg').textContent = x.message; } });
$('list').addEventListener('click', async e => {
  const { id, do: act } = e.target.dataset; if (!id) return;
  e.target.disabled = true;
  try { await call('/api/admin/comments/' + id, act === 'delete' ? 'DELETE' : 'PATCH', act === 'delete' ? undefined : { status: act }); await draw(); $('msg').textContent = 'Done.'; }
  catch (x) { $('msg').textContent = x.message; e.target.disabled = false; }
});
}
