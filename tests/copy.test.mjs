import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../public/copy.js';
const blank = () => ({ nation: 'ew', pay: 'unknown', company: { status: 'unknown', months: '' }, behaviour: {}, terms: {}, stages: [{ name: '', price: '', paid: '', done: 0 }] });
const rules = { blank, choices: { nation: ['ew', 'sc'], pay: ['credit', 'unknown'], 'c-status': ['active', 'unknown'] }, behaviour: ['stopped'], terms: ['price'], kinds: ['roof'] };
const file = (job, over) => JSON.stringify({ app: 'builder-risk-check', version: 1, job, quotes: {}, ...over });

test('a saved job opens the same', () => {
  const job = { ...blank(), nation: 'sc', pay: 'credit', company: { status: 'active', months: '19' }, behaviour: { stopped: true }, terms: { price: 'yes' }, stages: [{ name: 'Roof', price: '5000', paid: '100.5', done: 30, kind: 'roof', seen: { 0: true } }], at: 'pay' };
  assert.deepEqual(C.read(C.write(job, { price: 'total £5,000' }), rules), { job, quotes: { price: 'total £5,000' } });
});
test('other files are refused with a clear reason', () => {
  for (const bad of ['', 'hello', '[]', 'null', '{"app":"x"}', file(null), file([]), 'x'.repeat(C.MAX_BYTES + 1)]) assert.throws(() => C.read(bad, rules), /isn’t a saved builder check/);
  assert.throws(() => C.read(file({}, { version: 2 }), rules), /newer version/);
});
test('unknown or unsafe contents are dropped', () => {
  const { job, quotes } = C.read(`{"app":"builder-risk-check","version":1,"quotes":{"price":5,"evil":"x"},"job":{"__proto__":{"pay":"credit"},"nation":"<b>","extra":1,"company":"no","behaviour":{"stopped":"yes","evil":true},"terms":{"price":"maybe"},"at":"<script>","stages":[null,{"name":{"a":1},"price":-5,"paid":"1e999","done":900,"kind":"constructor"},{"name":"${'a'.repeat(500)}"}]}}`, rules);
  assert.equal(job.nation, 'ew'); assert.equal(job.pay, 'unknown'); assert.ok(!('extra' in job) && !('at' in job));
  assert.deepEqual(job.behaviour, {}); assert.deepEqual(job.terms, {}); assert.deepEqual(quotes, {});
  assert.deepEqual(job.stages[0], { name: '', price: '', paid: '', done: 100 });
  assert.equal(job.stages[1].name.length, 80);
});
test('a very long list of stages is cut', () => {
  assert.equal(C.read(file({ stages: Array(200).fill({ name: 'a' }) }), rules).job.stages.length, 40);
});
