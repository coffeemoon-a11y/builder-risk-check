import test from 'node:test';
import assert from 'node:assert/strict';
import F from '../public/finished.js';

test('stage names suggest the right kind of work', () => {
  for (const [name, kind] of [['Groundwork', 'ground'], ['Walls and roof', 'shell'], ['New roof', 'roof'], ['First fix electrics', 'first'], ['Plastering', 'plaster'], ['2nd fix', 'second'], ['Kitchen and finish', 'kitchen'], ['Tiling and plumbing', 'bathroom'], ['Painting', 'paint'], ['Plumbing and electrics', ''], ['', '']]) assert.equal(F.kindOf(name), kind, name);
});
test('every kind has points to look at, and sources that are secure links', () => {
  for (const nation of ['ew', 'sc', 'ni']) for (const kind of Object.keys(F.KINDS)) {
    const c = F.checklist(kind, nation);
    assert.ok(c.look.length >= 2, kind);
    if (kind !== 'other') assert.ok(c.sources.length, kind);
    for (const s of c.sources) assert.match(s[1], /^https:\/\//);
  }
  assert.equal(F.checklist('nonsense', 'ew'), null);
});
test('certificates follow the nation', () => {
  const papers = n => F.checklist('end', n).ask.join(' ');
  assert.match(papers('ew'), /within 8 weeks/); assert.match(papers('ew'), /30 days/);
  assert.match(F.checklist('ground', 'sc').ask.join(' '), /building warrant/);
  assert.match(papers('sc'), /building warrant/); assert.doesNotMatch(papers('sc') + papers('ni'), /30 days|8 weeks/);
});
test('the message only lists what is left', () => {
  const t = F.message('Plastering', ['It is smooth']);
  assert.match(t, /“Plastering” stage/); assert.match(t, /- It is smooth/);
});
