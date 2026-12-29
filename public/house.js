// The drawings. A house fills with bricks as work is finished, and stripes show money paid for work that isn't built.
// Colours come from style.css, so both light and dark themes work.
const Drawing = (() => {
  const BASE = 300, APEX = 36, SHAPE = 'M30 300V122L125 36L220 122V300Z', OUTLINE = 'M30 300V122L125 36L220 122V300';
  const range = (from, to, by) => { const out = []; for (let x = from; x < to; x += by) out.push(x); return out; };
  const pounds = n => '£' + Math.round(n).toLocaleString('en-GB');
  const mortar = range(118, 300, 13).map((y, row) => `<path d="M20 ${y}H230"/>` + range(20 + (row % 2 ? 12 : 0), 232, 24).map(x => `<path d="M${x} ${y}v13"/>`).join('')).join('');
  const stripes = range(-280, 240, 13).map(x => `<path d="M${x} 300l300-300"/>`).join('');
  const pane = (x, y) => `<rect x="${x}" y="${y}" width="40" height="44"/><path d="M${x + 20} ${y}v44M${x} ${y + 22}h40"/>`;

  // Labels sit beside the part they describe, but never closer together than their own height.
  function place(labels) {
    const gap = 50, sorted = labels.sort((a, b) => b.y - a.y);
    let floor = 252;
    for (const l of sorted) { l.top = Math.min(l.y - 14, floor); floor = l.top - gap; }
    const over = Math.min(0, ...sorted.map(l => l.top - 34));
    for (const l of sorted) l.top -= over;
    return sorted;
  }

  // key keeps the ids apart when two houses are on the page.
  function house(m, key = 'h') {
    const at = share => BASE - (BASE - APEX) * share;
    const built = m.price ? Math.min(1, m.finished / m.price) : 0, paid = m.price ? Math.min(1, built + m.ahead / m.price) : 0;
    const yBuilt = at(built), yPaid = at(paid), rest = Math.max(0, m.price - m.finished - m.ahead);
    const labels = [];
    if (m.price) {
      if (rest) labels.push({ y: (APEX + 30 + yPaid) / 2, cls: 'l-rest', big: pounds(rest), small: 'still to come' });
      if (m.ahead) labels.push({ y: (yPaid + yBuilt) / 2, cls: 'l-ahead', big: pounds(m.ahead), small: 'paid, not built' });
      if (m.finished) labels.push({ y: (yBuilt + BASE) / 2, cls: 'l-built', big: pounds(m.finished), small: 'built' });
    }
    place(labels);
    const words = m.price ? `Of ${pounds(m.price)}, work worth ${pounds(m.finished)} is built and ${pounds(m.ahead)} is paid but not built.` : 'An empty outline of a house. No prices entered yet.';
    return `<svg viewBox="0 0 390 318" role="img" aria-label="${words}">
<defs><clipPath id="${key}-shape"><path d="${SHAPE}"/></clipPath>
<clipPath id="${key}-built"><rect width="390" y="${yBuilt}" height="${BASE - yBuilt}"/></clipPath>
<clipPath id="${key}-ahead"><rect width="390" y="${yPaid}" height="${yBuilt - yPaid}"/></clipPath>
<clipPath id="${key}-solid"><rect width="390" y="${yPaid - 1}" height="${320 - yPaid}"/></clipPath>
<clipPath id="${key}-open"><rect width="390" height="${yPaid - 1}"/></clipPath></defs>
<path class="grass" d="M0 300C70 286 130 300 210 292S340 286 390 296V318H0Z"/>
<rect class="plan line" x="172" y="46" width="24" height="54"${paid > .99 ? '' : ' stroke-dasharray="6 6"'}/>
<path class="plan" d="${SHAPE}"/>
<g clip-path="url(#${key}-shape)"><g clip-path="url(#${key}-ahead)"><rect class="pale" width="260" height="318"/><g class="stripe">${stripes}</g></g>
<g clip-path="url(#${key}-built)"><rect class="brick" width="260" height="318"/><g class="mortar">${mortar}</g><path class="slate" d="M10 122H240L125 18Z"/></g></g>
<path class="line" clip-path="url(#${key}-open)" d="${OUTLINE}" stroke-dasharray="6 6"/><path class="line" clip-path="url(#${key}-solid)" d="${OUTLINE}"/>
<g class="pane">${pane(52, 170)}${pane(158, 170)}${pane(105, 92)}</g>
<rect class="door" x="104" y="236" width="42" height="64"/><circle class="knob" cx="137" cy="270" r="3"/>
${labels.map(l => `<path class="lead" d="M224 ${l.top + 14}h22"/><text class="big" x="252" y="${l.top + 15}">${l.big}</text><text class="small" x="252" y="${l.top + 34}">${l.small}</text>`).join('')}
</svg>`;
  }

  // One brick stands for the same amount in every stage. The largest stage gets at most 16.
  const SIZES = [50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];
  const brickValue = stages => SIZES.find(v => Math.max(0, ...stages.map(s => s.price)) / v <= 16) || 1e6;
  function bricks(s, value) {
    if (!s.price) return '';
    const n = Math.min(40, Math.max(1, Math.round(s.price / value))), share = x => Math.min(n, Math.round(x / s.price * n));
    let built = share(s.finished), paid = share(s.paid);
    if (s.finished > 0 && !built) built = 1;
    if (s.paid > s.finished && paid <= built) { if (built === n) built = n - 1; paid = built + 1; }
    return `<span class="bricks" aria-hidden="true">${range(0, n, 1).map(i => `<i class="${i < built ? 'b' : i < paid ? 'a' : ''}"></i>`).join('')}</span>`;
  }
  return { house, bricks, brickValue };
})();
