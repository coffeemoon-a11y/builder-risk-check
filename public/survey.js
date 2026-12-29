// The survey. It asks one short question per screen, then shows the result.
// Answers go into the same job the Payments and Checks tabs use, so anything can be changed later.
const surveySteps = job => {
  const written = ['messages', 'signed'].includes(job.contract), one = job.stages.length === 1;
  return [
    // A job already split into stages keeps its figures. They are edited in Payments.
    one && 'price', one && Number(job.stages[0].price) > 0 && 'paid', one && Number(job.stages[0].price) > 0 && 'done',
    // With nothing paid yet, nothing can have been paid for early.
    'timing', 'pay', !(one && job.stages[0].paid !== '' && Number(job.stages[0].paid) === 0) && 'materials', 'extras', 'behaviour', 'trader',
    job.trader === 'company' && 'c-status', job.trader === 'company' && 'c-overdue', job.trader === 'company' && 'c-closed',
    'references', 'insurance', 'contract', written && 'terms', 'where', 'nation'
  ].filter(Boolean);
};

function Survey({ questions, behaviour, esc, go, job, read, write, changed, place, finished }) {
  const $ = id => document.getElementById(id);
  const choices = Object.fromEntries(Object.values(questions).flat().map(q => [q[0], q[2]]));
  const REGISTER = 'You can look this up for free on the <a href="https://find-and-update.company-information.service.gov.uk/" target="_blank" rel="noopener">Companies House register</a>.';
  const ASK = {
    price: ['What is the total price?', 'Include every stage and any VAT. A rough figure is fine.'],
    paid: ['How much have you paid so far?', 'Include any deposit and materials.'],
    done: ['How much of the work is built?', 'Go by what you can see, not by what you’ve been told.'],
    timing: ['When are payments due?', ''],
    pay: ['How do you pay?', 'Choose the main way.'],
    materials: ['Have you paid for materials early?', 'For example, a kitchen, windows or roof tiles.'],
    extras: ['Has there been any extra work?', 'Work that wasn’t in the first price.'],
    behaviour: ['Has any of this happened?', 'Tick all that apply.'],
    trader: ['Who is the builder?', 'Your quote or invoice should say.'],
    'c-status': ['Is the company still active?', REGISTER],
    'c-overdue': ['Is anything marked overdue?', 'The register shows this next to accounts and the confirmation statement.'],
    'c-closed': ['Did its directors run other companies that became insolvent?', 'On the register, open People and choose a director’s name.'],
    references: ['Did you check recent references?', ''],
    insurance: ['Have you seen their insurance?', 'Ask for the public liability certificate.'],
    contract: ['What agreement do you have?', 'Emails and messages can count.'],
    terms: ['What does your agreement cover?', 'Tick what it covers. Anything you leave blank counts as missing.'],
    where: ['Where did you agree the job?', 'This affects your right to cancel.'],
    nation: ['Where is the home?', 'The law and the help you can get depend on it.']
  };
  let now = 'price', overPrice = '';
  const move = by => {
    const steps = surveySteps(job()), next = steps[steps.indexOf(now) + by];
    if (next) go('q-' + next); else if (by > 0) finished(); else go('result');
  };
  const error = text => { $('q-error').textContent = text; };
  const buttons = (next, skip) => `<button class="btn" id="q-next">${next}</button>${skip ? `<button type="button" class="link" id="q-skip">${skip}</button>` : ''}`;
  const ticks = (list, on) => list.map(([k, t]) => `<label class="tick"><input type="checkbox" value="${k}"${on(k) ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('');
  const sureOrNot = () => { $('q-next').textContent = $('q-body').querySelector('input:checked') ? 'Next' : 'None of these'; };

  function open(id) {
    const steps = surveySteps(job()), s = job().stages[0];
    now = steps.includes(id) ? id : steps[0]; overPrice = ''; place(now);
    const at = steps.indexOf(now);
    // Count the paid and built questions from the start, so the total doesn't jump after the price.
    const total = now === 'price' ? surveySteps({ ...job(), stages: [{ price: 1 }] }).length : steps.length;
    $('q-count').textContent = `Question ${at + 1} of ${total}`; $('q-progress').value = (at + 1) / total;
    $('q-title').textContent = ASK[now][0]; $('q-help').innerHTML = ASK[now][1]; $('q-help').hidden = !ASK[now][1]; error('');
    const body = $('q-body');
    if (now === 'price' || now === 'paid') body.innerHTML = `<div class="money"><span aria-hidden="true">£</span><input id="q-money" type="number" min="0" inputmode="decimal" aria-labelledby="q-title" value="${esc(s[now])}"></div>${buttons('Next', now === 'paid' ? 'Nothing yet' : '')}`;
    else if (now === 'done') {
      body.innerHTML = `<output class="much" id="q-much"></output><input id="q-done" type="range" min="0" max="100" step="5" aria-labelledby="q-title" value="${esc(s.done)}">${buttons('Next')}<div id="q-house"></div>`;
      fillHouse();
    } else if (now === 'behaviour') { body.innerHTML = ticks(behaviour, k => job().behaviour[k]) + buttons('Next'); sureOrNot(); }
    else if (now === 'terms') body.innerHTML = ticks(RiskEngine.TERMS, k => job().terms[k] === 'yes') + buttons('Next', 'I’m not sure');
    else body.innerHTML = choices[now].map(([v, t]) => `<button type="button" class="answer" value="${v}" aria-pressed="${read(now) === v && v !== 'unknown'}">${esc(t)}</button>`).join('');
  }
  function fillHouse() {
    $('q-much').textContent = $('q-done').value + '%'; $('q-done').setAttribute('aria-valuetext', $('q-done').value + '% built');
    $('q-house').innerHTML = Drawing.house(RiskEngine.money({ stages: [{ ...job().stages[0], done: $('q-done').value }] }), 'q');
  }

  $('q-body').addEventListener('input', () => { if (now === 'done') fillHouse(); if (now === 'behaviour') sureOrNot(); error(''); });
  $('q-body').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('answer')) { write(now, b.value); changed(); move(1); }
    else if (b.id === 'q-skip') { if (now === 'paid') job().stages[0].paid = 0; if (now === 'terms') job().terms = {}; changed(); move(1); }
  });
  $('q-form').addEventListener('submit', e => {
    e.preventDefault();
    const s = job().stages[0];
    if (now === 'price' || now === 'paid') {
      const v = $('q-money').value;
      if (v === '' || Number(v) < 0 || (now === 'price' && !Number(v))) { error(now === 'price' ? 'Enter a price in pounds. A rough figure is fine.' : 'Enter an amount in pounds, or choose “Nothing yet”.'); $('q-money').focus(); return; }
      if (now === 'paid' && Number(v) > Number(s.price) && overPrice !== v) { overPrice = v; error(`That is more than the total price of ${RiskEngine.gbp(s.price)}. Check both figures, or tap Next again if it is right.`); $('q-money').focus(); return; }
      s[now] = v;
    } else if (now === 'done') s.done = $('q-done').value;
    else if (now === 'behaviour') job().behaviour = Object.fromEntries([...$('q-body').querySelectorAll('input:checked')].map(x => [x.value, true]));
    else if (now === 'terms') job().terms = Object.fromEntries([...$('q-body').querySelectorAll('input')].map(x => [x.value, x.checked ? 'yes' : 'no']));
    else return;
    changed(); move(1);
  });
  $('q-back').addEventListener('click', () => move(-1));
  $('q-exit').addEventListener('click', () => go('result'));
  return { open };
}
if (typeof module === 'object') module.exports = { surveySteps };
