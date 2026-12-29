import test from 'node:test';
import assert from 'node:assert/strict';
import E from '../public/engine.js';
import * as ch from '../src/companies-house.mjs';

const allTerms = v => Object.fromEntries(E.TERMS.map(t => [t[0], v]));
const stage = (price, paid, done) => ({ name: 'Stage', price, paid, done });
const good = (over = {}) => ({
  nation: 'ew', trader: 'company', company: { status: 'active', overdue: 'no', closed: 'no', months: 90 },
  contract: 'signed', terms: allTerms('yes'), references: 'yes', insurance: 'yes', pay: 'credit', where: 'home', timing: 'finished', materials: 'none',
  behaviour: {}, stages: [stage(5000, 5000, 100), stage(5000, 0, 0)], ...over
});
// Made-up deals. They show the rules do what they are meant to, not that the rules predict real builders.
const cases = [
  ['a well-run job', good(), 'low', []],
  ['no deposit, but paid ahead mid-job', good({ stages: [stage(5000, 5000, 40), stage(5000, 0, 0)] }), 'high', ['paid-ahead']],
  ['a small gap', good({ stages: [stage(5000, 5000, 70), stage(5000, 0, 0)] }), 'medium', ['paid-ahead']],
  ['a gap under 10% is not flagged', good({ stages: [stage(5000, 5000, 90), stage(5000, 0, 0)] }), 'low', []],
  ['a deposit of exactly 25% before work starts', good({ stages: [stage(10000, 2500, 0)] }), 'high', ['paid-ahead']],
  ['stopped, with money paid ahead', good({ stages: [stage(10000, 500, 0)], behaviour: { stopped: true } }), 'high', ['stopped']],
  ['stopped, but the builder is owed money', good({ stages: [stage(10000, 0, 50)], behaviour: { stopped: true } }), 'medium', ['stopped']],
  ['company in liquidation', good({ company: { status: 'insolvent', overdue: 'no', closed: 'no' } }), 'high', ['insolvent']],
  ['spoken agreement only', good({ contract: 'verbal' }), 'medium', ['verbal']],
  ['agreed by email with every point covered', good({ contract: 'messages' }), 'low', []],
  ['email that never says what payments are for', good({ contract: 'messages', terms: { ...allTerms('yes'), stages: 'no' } }), 'medium', ['key-terms']],
  ['three medium signs add up', good({ behaviour: { missedDays: true, asksEarly: true }, pay: 'cash' }), 'high', ['missed-days', 'asks-early', 'cash']],
  ['sole trader is not a warning', good({ trader: 'sole' }), 'low', ['sole']],
  ['young company alone is not a warning', good({ company: { status: 'active', overdue: 'no', closed: 'no', months: 6 } }), 'low', ['young']],
  ['almost nothing checked is never "low"', good({ trader: 'unknown', references: 'unknown', insurance: 'unknown' }), 'unsure', []],
  ['paying by date', good({ timing: 'dates' }), 'medium', ['date-payments']],
  ['paying by date is not counted twice with "no stages agreed"', good({ timing: 'dates', terms: { ...allTerms('yes'), stages: 'no' } }), 'medium', ['date-payments', 'some-terms']],
  ['paying before each stage', good({ timing: 'before' }), 'medium', ['before-payments']],
  ['materials that never came', good({ materials: 'waiting' }), 'medium', ['materials']],
  ['missing materials do not count twice when already paid ahead', good({ materials: 'waiting', timing: 'dates', stages: [stage(5000, 5000, 70), stage(5000, 0, 0)] }), 'medium', ['paid-ahead', 'date-payments', 'materials']],
  ['extras with no written price', good({ extras: 'unpriced' }), 'medium', ['extras']],
  ['an empty form', {}, 'unsure', []]
];
for (const [name, deal, level, ids] of cases) test('deal: ' + name, () => {
  const r = E.assess(deal);
  assert.equal(r.level, level, JSON.stringify(r.signs.map(s => s.id)));
  assert.deepEqual(r.signs.map(s => s.id).sort(), [...ids].sort());
});

test('advice follows the nation', () => {
  const claim = n => E.assess(good({ nation: n })).steps.find(s => s.id === 'claim').body;
  assert.match(claim('ew'), /£10,000/); assert.match(claim('sc'), /£5,000/); assert.match(claim('ni'), /£5,000/);
  assert.ok(!E.assess(good({ nation: 'ni', terms: {} })).steps.some(s => s.id === 'dispute-clause'));
  assert.ok(!/Each side gives something/.test(E.assess(good({ nation: 'sc' })).contract.points.join()));
});
test('credit card advice changes above £30,000', () => {
  const s = p => E.assess(good({ pay: 'transfer', stages: [stage(p, 0, 0)] })).steps.find(x => x.id === 'credit').body;
  assert.match(s(30001), /outside section 75/); assert.doesNotMatch(s(30000), /outside section 75/);
});
test('odd money input does not break the sums', () => {
  const m = E.money({ stages: [{ price: 'abc', paid: -5, done: 400 }, { price: '1000', paid: '1000', done: 200 }] });
  assert.equal(m.price, 1000); assert.equal(m.ahead, 0);
});
test('AI reading: an invented quote is rejected', () => {
  const text = 'Total £9,000 inc VAT.\nPay  on   completion of “first fix”.';
  const r = E.verifyReading(text, {
    price: { found: true, quote: 'Total £9,000 inc VAT' }, stages: { found: true, quote: 'completion of "first fix"' },
    dates: { found: true, quote: 'finish by 1 May' }, scope: { found: true, quote: '' }, changes: { found: false }
  });
  assert.equal(r.price.value, 'yes'); assert.equal(r.stages.value, 'yes');
  assert.equal(r.dates.value, 'unknown'); assert.equal(r.scope.value, 'unknown');
  assert.equal(r.changes.value, 'no'); assert.equal(r.disputes.value, 'unknown');
  assert.equal(E.verifyReading(text, null).price.value, 'unknown');
});

// Made-up records in the shape the Companies House documentation describes.
const fake = routes => async p => routes[p.split('?')[0]] ?? null;
const profile = { company_name: 'EXAMPLE BUILDERS LTD', company_number: '00000001', company_status: 'active', date_of_creation: '2025-06-30', accounts: { overdue: true } };
const director = { officer_role: 'director', links: { officer: { appointments: '/officers/a/appointments' } } };
const appts = list => ({ total_results: list.length, items: list.map(([n, s]) => ({ appointed_to: { company_number: n, company_name: 'CO ' + n, company_status: s } })) });
test('Companies House: facts come from the record', async () => {
  const f = await ch.facts(fake({ '/company/00000001': profile, '/company/00000001/officers': { items: [director] }, '/officers/a/appointments': appts([['00000001', 'active'], ['2', 'liquidation'], ['3', 'dissolved']]) }), '00000001', new Date(2026, 11, 24));
  assert.equal(f.months, 17); assert.equal(f.overdue, 'yes'); assert.equal(f.closed, 'yes');
  assert.match(f.closedDetail, /^1 other company.*CO 2\.$/);
});
test('Companies House: a list that could not be read is unknown, not clean', async () => {
  const f = await ch.facts(fake({ '/company/00000001': profile, '/company/00000001/officers': { items: [director] } }), '00000001');
  assert.equal(f.closed, 'unknown');
  assert.equal(await ch.facts(fake({}), '9'), null);
});

test('a large payment still to come asks for the insurance end date', () => {
  const has = d => E.assess(d).steps.some(s => s.id === 'insurance-again');
  assert.ok(has(good())); // half the price is still to come
  assert.ok(!has(good({ stages: [stage(9000, 9000, 100), stage(1000, 0, 0)] })));
  assert.ok(!has(good({ insurance: 'no' })));
});
test('every step links to a source', () => {
  for (const nation of ['ew', 'sc', 'ni']) for (const s of E.assess(good({ nation, timing: 'dates', materials: 'waiting', extras: 'unpriced', contract: 'verbal', pay: 'transfer' })).steps) assert.ok(s.sources.length && s.sources.every(x => x && /^https:/.test(x[1])), s.id);
});

test('messages to copy name the stage that is furthest ahead, and never blame the builder', () => {
  const r = E.assess({ timing: 'dates', materials: 'waiting', extras: 'unpriced', behaviour: { stopped: true }, stages: [{ name: 'Roof', price: 1000, paid: 500, done: 40 }, { name: 'Plastering', price: 5000, paid: 3000, done: 0 }] });
  const say = Object.fromEntries(r.steps.filter(s => s.say).map(s => [s.id, s.say]));
  assert.match(say['catch-up'], /“Plastering” stage/);
  for (const id of ['restart', 'retime', 'materials', 'extras', 'write-it-down']) assert.ok(say[id], id);
  assert.doesNotMatch(Object.values(say).join(' '), /scam|fraud|rogue|dishonest/i);
  const unnamed = E.assess({ stages: [{ name: '', price: 1000, paid: 900, done: 0 }] }).steps.find(s => s.id === 'catch-up').say;
  assert.match(unnamed, /the work I have already paid for/);
});

test('the headline leads with the most urgent fact and never contradicts the level', () => {
  const good = { timing: 'finished', contract: 'signed', references: 'yes', insurance: 'yes', trader: 'sole', terms: Object.fromEntries(E.TERMS.map(t => [t[0], 'yes'])) };
  const small = E.assess({ ...good, stages: [{ price: 100000, paid: 9900, done: 0 }] });
  assert.equal(small.level, 'low'); assert.match(small.headline, /£9,900 ahead, which is under 10%/);
  const bust = E.assess({ trader: 'company', company: { status: 'insolvent' }, stages: [{ price: 20000, paid: 10000, done: 0 }] });
  assert.match(bust.headline, /insolvency process\. You are £10,000 ahead/);
  assert.equal(E.assess({ behaviour: { stopped: true }, stages: [] }).level, 'medium');
  assert.doesNotMatch(E.assess({ behaviour: { stopped: true }, stages: [] }).signs[0].evidence, /not paid ahead/);
});
test('advice about future payments stops when nothing is left to pay', () => {
  const ids = deal => E.assess(deal).steps.map(s => s.id), full = { pay: 'transfer', timing: 'dates' };
  const done = ids({ ...full, stages: [{ price: 15000, paid: 15000, done: 100 }] });
  assert.ok(done.includes('wrap-up'));
  for (const id of ['stages', 'credit', 'trusted', 'snagging', 'retime', 'write-it-down']) assert.ok(!done.includes(id), id);
  const gone = ids({ ...full, behaviour: { stopped: true }, stages: [{ price: 20000, paid: 20000, done: 50 }] });
  assert.ok(gone.includes('restart') && gone.includes('catch-up') && !gone.includes('credit'));
  assert.ok(ids({ stages: [{ price: 15000, paid: 9000, done: 100 }] }).includes('wrap-up'));
});
test('someone who paid by credit card and was left is pointed to the card company', () => {
  const ids = (pay, price) => E.assess({ pay, behaviour: { stopped: true }, stages: [{ price, paid: price, done: 50 }] }).steps.map(s => s.id);
  assert.ok(ids('credit', 20000).includes('card-claim'));
  assert.ok(!ids('transfer', 20000).includes('card-claim') && !ids('credit', 40000).includes('card-claim'));
});
