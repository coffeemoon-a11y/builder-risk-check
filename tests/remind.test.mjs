// The calendar reminder before a payment.
import test from 'node:test';
import assert from 'node:assert/strict';
import R from '../public/remind.js';
const now = new Date(2027, 0, 10, 12), day = t => t && [t.getMonth() + 1, t.getDate(), t.getHours()].join();

test('it reminds the day before, or on the day, but never in the past', () => {
  assert.equal(day(R.when('2027-01-15', now)), '1,14,9'); assert.equal(day(R.when('2027-01-11', now)), '1,11,9'); assert.equal(day(R.when('2027-03-01', now)), '2,28,9');
  for (const d of ['2027-01-10', '2026-12-01', '2027-02-30', '', 'x']) assert.equal(R.when(d, now), null, d);
});
test('the file follows the calendar format', () => {
  const f = R.file({ name: 'Tiles, grout; and é' + '’'.repeat(60) + '\nEND:VEVENT', at: R.when('2027-01-15', now), points: ['Nothing leaks', 'Tiles line up'], link: 'https://x.test/check', id: 'abc', now });
  const raw = f.split('\r\n'); assert.equal(raw.pop(), ''); assert.ok(!/[^\r]\n/.test(f)); for (const l of raw) assert.ok(Buffer.byteLength(l) <= 75, l);
  const lines = f.replace(/\r\n /g, '').split('\r\n');
  assert.ok(lines.includes('DTSTART:20270114T090000')); assert.ok(lines.includes('DTEND:20270114T091500')); assert.match(lines.find(l => l.startsWith('DTSTAMP')), /^DTSTAMP:\d{8}T\d{6}Z$/);
  assert.equal(lines.filter(l => l === 'END:VEVENT').length, 1); assert.match(lines.find(l => l.startsWith('SUMMARY')), /Tiles\\, grout\\; and é’+\\nEND:VEVENT/);
  assert.match(lines.find(l => l.startsWith('DESCRIPTION')), /Nothing leaks\\n- Tiles line up\\n\\nCheck the payment: https:\/\/x\.test\/check/);
});
