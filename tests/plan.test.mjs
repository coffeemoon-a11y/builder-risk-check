// The work plan: sharing by link, who agreed to what, and the sums for extra costs. All jobs here are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import Share from '../public/share.js';
import Costs from '../public/costs.js';
import Pictures from '../public/pictures.js';
import Finished from '../public/finished.js';
const { CHOICES } = Pictures;
const plan = (over = {}) => Share.cleanPlan({ v: 1, id: 'p1', ver: 1, name: 'Bathroom', now: 'first', items: [{ id: 'a', room: 'Bathroom', c: 'toilet', o: 'hung', n: 'White' }], quote: 3000, costs: [], ...over }, CHOICES);
const might = (o = {}) => ({ id: 'm1', k: 'might', w: 'Rotten boards', per: 'sheet', p: 60, cap: 0, ...o });
const found = (o = {}) => ({ id: 'f1', k: 'found', w: 'Rotten boards', per: 'sheet', p: 60, q: 2, from: 'm1', ...o });

test('every option has its own drawing, a time to settle it and a finished list', () => {
  for (const [k, c] of Object.entries(CHOICES)) {
    assert.ok(['first', 'fit'].includes(c.by) && Finished.KINDS[c.kind] && c.why, k);
    const drawn = Object.keys(c.o).map(o => { assert.ok(Pictures.has(k, o), k + ' ' + o); return Pictures.svg(k, o); });
    assert.equal(new Set(drawn).size, drawn.length, k); assert.ok(!drawn.join().includes('undefined') && !drawn.join().includes('NaN'));
  }
});
test('the homeowner’s own picture travels with the plan, and changing it asks for a new answer', async () => {
  const pic = '/9j/' + 'A'.repeat(200), it = (id, o = {}) => ({ id, room: 'Bathroom', c: 'toilet', o: 'own', ph: pic, ...o });
  const p = plan({ items: [it('a')] }), i = p.items[0]; assert.equal(i.o, 'own'); assert.deepEqual(Share.cleanPlan(await Share.unpack(await Share.pack(p)), CHOICES), p);
  i.r = { s: 'ok', m: Share.mark(i) }; assert.equal(Share.state(i), 'agreed'); i.ph += 'B'; assert.equal(Share.state(i), 'changed');
  assert.equal(plan({ items: [it('a', { ph: '"><img src=x>' })] }).items[0].o, ''); assert.equal(plan({ items: [it('a', { ph: '/9j/' + 'A'.repeat(9000) })] }).items[0].ph, undefined);
  assert.equal(plan({ items: ['a', 'b', 'c', 'd', 'e'].map(x => it(x)) }).items.filter(x => x.ph).length, Share.MAX_PICTURES);
});
test('a damaged photo is dropped from a choice, a cost and an answer', () => {
  for (const ph of ['/9j/A', '/9j/AAAAA', '/9j/AA=', '/9j/A===', '/9j/AA==AAAA']) {
    const p = plan({ items: [{ id: 'a', room: 'Bathroom', c: 'toilet', o: 'own', ph }], costs: [found({ ph })] });
    assert.equal(p.items[0].ph, undefined, ph); assert.equal(p.items[0].o, ''); assert.equal(p.costs[0].ph, undefined, ph);
    const a = Share.cleanAnswers({ v: 1, plan: 'p1', at: 1, r: {}, costs: [found({ ph })] }, CHOICES, p); assert.equal(a.costs.length, 1); assert.equal(a.costs[0].ph, undefined, ph);
  }
  for (const ph of ['/9j/AAAA', '/9j/AAA=', '/9j/AA==']) { assert.equal(Costs.jpeg(ph), true); atob(ph); }
});
test('a plan survives the trip through a link', async () => {
  const p = plan({ costs: [might()] }), s = await Share.pack(p);
  assert.match(s, /^[\w-]+$/); assert.deepEqual(Share.cleanPlan(await Share.unpack(s), CHOICES), p);
  assert.deepEqual(Share.find(`Hello\nhttps://x.test/#plan=${s}\nThanks`), { kind: 'plan', data: s });
});
test('damaged, huge and unknown content is refused or dropped', async () => {
  for (const s of ['1zz', '', '2abc', 'x'.repeat(70000)]) await assert.rejects(Share.unpack(s));
  await assert.rejects(Share.pack('x'.repeat(300000)).then(Share.unpack));
  assert.throws(() => Share.cleanPlan({ v: 1, id: '<b>', items: [] }, CHOICES));
  const p = plan({ evil: 1, items: [{ id: 'a', room: 7, c: 'constructor', o: 'x', t: 'Shelf' }, { id: 'a', c: 'toilet' }, { id: 'b', c: 'toilet', o: 'nope' }, null, { id: 'c' }] });
  assert.equal(p.evil, undefined); assert.deepEqual(p.items.map(i => [i.id, i.c, i.t, i.o]), [['a', '', 'Shelf', ''], ['b', 'toilet', '', '']]);
  assert.equal(Costs.clean([found({ ph: '"><img>' })], x => x)[0].ph, undefined);
});
test('changing a choice after the builder said yes undoes the agreement', () => {
  const p = plan(), i = p.items[0]; assert.equal(Share.state(i), 'waiting');
  Share.merge(p, Share.cleanAnswers({ v: 1, plan: 'p1', r: { a: { s: 'ok', m: Share.mark(i) } } }, CHOICES, p)); assert.equal(Share.state(i), 'agreed');
  i.o = 'floor'; assert.equal(Share.state(i), 'changed'); i.o = 'hung'; assert.equal(Share.state(i), 'agreed');
});
test('opening an old answer again does not undo a later agreement', () => {
  const p = plan(), i = p.items[0], send = (at, s, o) => Share.merge(p, Share.cleanAnswers({ v: 1, plan: 'p1', at, r: { a: { s, o, m: Share.mark(i) } } }, CHOICES, p));
  assert.equal(send(100, 'other', 'floor'), 1); i.o = 'floor'; i.r = { s: 'ok', n: '', d: '', m: Share.mark(i) };
  assert.equal(send(100, 'other', 'back'), 0); assert.equal(Share.state(i), 'agreed'); assert.equal(send(200, 'talk'), 1);
});
test('an answer dated far ahead cannot block later ones', () => {
  const p = plan(), i = p.items[0], send = (at, s) => Share.merge(p, Share.cleanAnswers({ v: 1, plan: 'p1', at, r: { a: { s, m: Share.mark(i) } } }, CHOICES, p));
  send(Date.now() + 1e12, 'talk'); assert.equal(send(Date.now(), 'ok'), 1); assert.equal(Share.state(i), 'agreed');
});
test('contact details are spotted before sending', () => {
  assert.equal(Share.contact('12 tiles, 30cm x 60cm, £1,200 on 14 January'), '');
  assert.equal(Share.contact('call 07700 900123, SW1A 1AA'), 'a phone number and a postcode');
});
test('only the homeowner can accept an extra cost', () => {
  const p = plan(), i = p.items[0];
  Share.merge(p, Share.cleanAnswers({ v: 1, plan: 'p1', r: { a: { s: 'cost', n: '£90', yes: true, m: Share.mark(i) } }, costs: [found({ s: 'yes', m: Costs.mark(found()) }), might({ s: 'yes', cap: 99, m: Costs.mark(might()) })] }, CHOICES, p));
  assert.equal(Share.state(i), 'cost');
  const w = Costs.work(p.costs, p.quote); assert.deepEqual([w.at.f1, w.at.m1, w.agreed, w.pending], ['decide', 'decide', 0, 120]);
  assert.throws(() => Share.merge(p, { plan: 'other', r: {} }));
});
test('the total holds only the quote and what was agreed', () => {
  const list = Costs.clean([might(), found(), found({ id: 'f2', q: 1, p: 12.35, from: '' })], x => x);
  assert.equal(Costs.work(list, 3000).expect, 3000);
  Costs.decide(list[1], 'yes'); Costs.decide(list[2], 'no');
  const w = Costs.work(list, 3000); assert.deepEqual([w.expect, w.agreed, w.pending], [3120, 120, 0]);
  list[1].q = 5; assert.deepEqual([Costs.work(list, 3000).at.f1, Costs.work(list, 3000).expect], ['decide', 3000]); // a changed amount needs a new yes
  assert.equal(Costs.work(list, '').expect, '');
});
test('a limit agreed early covers finds up to that number, at that price', () => {
  const list = Costs.clean([might({ cap: 3 }), found(), found({ id: 'f2' }), found({ id: 'f3', q: 1, p: 75 })], x => x);
  assert.equal(Costs.work(list, 0).at.f1, 'decide'); // the price itself isn't agreed yet
  Costs.decide(list[0], 'yes');
  assert.deepEqual(Costs.work(list, 1000), { at: { m1: 'yes', f1: 'within', f2: 'decide', f3: 'decide' }, agreed: 120, pending: 195, quote: 1000, expect: 1120 });
});
test('an extra cost on a choice counts once the homeowner accepts it', () => {
  const p = plan(), i = p.items[0];
  Share.merge(p, Share.cleanAnswers({ v: 1, plan: 'p1', at: 5, r: { a: { s: 'cost', p: '£140', m: Share.mark(i) } } }, CHOICES, p));
  assert.deepEqual([Share.sums(p).expect, Share.sums(p).pending], [3000, 140]);
  i.r.yes = true; assert.deepEqual([Share.sums(p).expect, Share.sums(p).pending], [3140, 0]);
  i.o = 'floor'; assert.equal(Share.sums(p).expect, 3000); // changing the choice undoes it
});
test('money is read the way people type it', () => {
  assert.deepEqual(['£3,000', ' 12.5 ', '', 'abc', '-4', 1e9].map(Costs.money), [3000, 12.5, '', '', '', '']);
  assert.equal(Costs.pounds(1234.5), '£1,234.50');
});
