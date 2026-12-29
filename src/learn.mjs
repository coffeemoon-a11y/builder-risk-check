// Turns checked comments into suggestions for a person to consider.
// It never changes a rule: people may rely on the result when deciding whether to pay.
const MIN = 10, SHARE = 0.6; // JUDGEMENT: enough opinions, and a clear majority

export function suggestions(rows) {
  const out = [], tally = {};
  const calm = rows.filter(r => r.kind === 'too-calm' && (r.level === 'low' || r.level === 'unsure'));
  if (calm.length) out.push({ urgent: true, text: `${calm.length} ${calm.length === 1 ? 'person says' : 'people say'} a real problem was missed when the result was low or not enough checked. Read ${calm.length === 1 ? 'it' : 'these'} before other work.`, ids: calm.map(r => r.id) });
  for (const r of rows) {
    if (!['helpful', 'too-worried', 'too-calm'].includes(r.kind)) continue;
    for (const s of r.signs) { const t = tally[s] ??= { n: 0, 'too-worried': 0, 'too-calm': 0, helpful: 0 }; t.n++; t[r.kind]++; }
  }
  for (const [sign, t] of Object.entries(tally)) {
    if (t.n < MIN) continue;
    if (t['too-worried'] / t.n >= SHARE) out.push({ urgent: false, text: `Consider making “${sign}” count for less: ${t['too-worried']} of ${t.n} comments with it said the result was too worried.` });
    if (t['too-calm'] / t.n >= SHARE) out.push({ urgent: false, text: `Consider making “${sign}” count for more: ${t['too-calm']} of ${t.n} comments with it said a real problem was missed.` });
  }
  return out;
}
