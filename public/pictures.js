// The choices, and a drawing for each option, so both people picture the same thing.
// by: 'first' = settle it before pipes and cables go in. 'fit' = settle it before things are ordered and fitted.
// The timing follows the sources below. A builder can always give an exact date.
const Pictures = (() => {
  const SOURCES = [
    ['Homebuilding & Renovating: first fix and second fix', 'https://www.homebuilding.co.uk/structure/first-fix-vs-second-fix'],
    ['Checkatrade: first fix electrics', 'https://www.checkatrade.com/blog/planning-guides/first-fix-electrics'],
    ['Book a Builder UK: when to fix decisions', 'https://www.bookabuilderuk.com/blog/renovation-decision-freeze-checklist'],
    ['IET: socket and switch heights', 'https://electrical.theiet.org/media/1495/accessory_mounting_heights.pdf']
  ];
  const CHOICES = {
    layout: { t: 'Kitchen layout', by: 'first', kind: 'kitchen', rooms: ['Kitchen'], why: 'Pipes, cables and sockets all follow the layout.', o: { one: 'One wall', galley: 'Two facing rows', l: 'L shape', u: 'U shape', island: 'With an island' } },
    toilet: { t: 'Toilet', by: 'first', kind: 'bathroom', rooms: ['Bathroom'], why: 'The waste pipe and any frame go in before the wall is closed.', o: { floor: 'Cistern on show', back: 'Cistern hidden, stands on the floor', hung: 'Cistern hidden, hangs on the wall' } },
    shower: { t: 'Shower', by: 'first', kind: 'bathroom', rooms: ['Bathroom'], why: 'The drain and the floor are built to suit it.', o: { level: 'Level with the floor', tray: 'Low tray and screen', bath: 'Over the bath' } },
    sockets: { t: 'Socket height', by: 'first', kind: 'first', rooms: ['Kitchen', 'Living room', 'Bedroom', 'Hall'], why: 'Moving a socket after plastering means cutting into the wall. New homes use 45cm or higher.', o: { low: 'Just above the skirting', mid: 'Raised, about 45cm up' } },
    lights: { t: 'Lights', by: 'first', kind: 'first', rooms: ['Kitchen', 'Bathroom', 'Living room', 'Bedroom', 'Hall'], why: 'Cables go in before the ceiling is closed.', o: { pendant: 'One light in the middle', spots: 'Spotlights', wall: 'Wall lights' } },
    pipes: { t: 'Pipes', by: 'first', kind: 'first', rooms: ['Kitchen', 'Bathroom'], why: 'Pipes can only be hidden while the wall is open.', o: { hidden: 'Hidden in the wall', boxed: 'Boxed in', show: 'On show' } },
    door: { t: 'Door', by: 'first', kind: 'second', rooms: ['Kitchen', 'Bathroom', 'Living room', 'Bedroom'], why: 'The frame goes in early, and light switches go on the side that opens.', o: { left: 'Into the room, hinges on the left', right: 'Into the room, hinges on the right', out: 'Out of the room', slide: 'Sliding' } },
    cupboards: { t: 'Wall cupboards', by: 'fit', kind: 'kitchen', rooms: ['Kitchen'], why: 'It changes what is ordered.', o: { gap: 'Gap above', top: 'Up to the ceiling', shelf: 'Open shelves instead' } },
    behind: { t: 'Wall behind the worktop', by: 'fit', kind: 'kitchen', rooms: ['Kitchen'], why: 'The worktop, tiles and sockets need to fit together.', o: { upstand: 'Low strip, then paint', tiles: 'Tiles', panel: 'One full panel' } },
    tiled: { t: 'How far the tiles go', by: 'fit', kind: 'bathroom', rooms: ['Bathroom'], why: 'It sets how many tiles to order.', o: { splash: 'Just behind the basin and bath', half: 'Half way up', full: 'Up to the ceiling' } },
    pattern: { t: 'Tile pattern', by: 'fit', kind: 'bathroom', rooms: ['Kitchen', 'Bathroom'], why: 'Some patterns waste more tiles and take longer.', o: { brick: 'Brick pattern', grid: 'Straight lines', upright: 'Upright', herring: 'Herringbone' } },
    grout: { t: 'Lines between tiles', by: 'fit', kind: 'bathroom', rooms: ['Bathroom'], why: 'It is hard to change once it has set.', o: { match: 'Same colour as the tile', dark: 'Darker, so lines stand out' } },
    edge: { t: 'Edge of the tiles', by: 'fit', kind: 'bathroom', rooms: ['Bathroom'], why: 'A trim goes in as the tiles go up.', o: { metal: 'Slim metal trim', round: 'Rounded trim', none: 'No trim' } },
    boards: { t: 'Floorboard direction', by: 'fit', kind: 'second', rooms: ['Kitchen', 'Living room', 'Bedroom', 'Hall'], why: 'It can’t be turned once it is laid.', o: { away: 'Away from the door', across: 'Across the room', herring: 'Herringbone' } },
    join: { t: 'Floor between rooms', by: 'fit', kind: 'second', rooms: ['Hall', 'Kitchen'], why: 'The floors may need to finish at the same height.', o: { through: 'Carries straight through', strip: 'Strip at the doorway' } },
    skirting: { t: 'Skirting board', by: 'fit', kind: 'second', rooms: ['Living room', 'Bedroom', 'Hall'], why: 'It is ordered with the doors and frames.', o: { square: 'Plain square', round: 'Rounded top', shaped: 'Traditional shape' } }
  };

  const R = (x, y, w, h, c, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="${c}"${r ? ` rx="${r}"` : ''}/>`;
  const P = (d, c) => `<path d="${d}" class="${c}"/>`;
  const C = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" class="${c}"/>`;
  const room = (floor = 108) => R(0, 0, 200, 130, 'pw') + R(0, floor, 200, 130 - floor, 'pf');
  const grid = (x, y, w, h, tw, th, shift = 0, c = 'pt') => {
    let s = '';
    for (let r = 0; r * th < h; r++) for (let q = -1; q * tw < w; q++) {
      const a = Math.max(0, q * tw + (r % 2 ? shift : 0)), b = Math.min(w, (q + 1) * tw + (r % 2 ? shift : 0));
      if (b - a > .5) s += R(x + a, y + r * th, b - a, Math.min(th, h - r * th), c);
    }
    return s;
  };
  // Two-by-one blocks. Each step of one across and one down repeats the pair, and the bands repeat every four.
  const herring = (c, u = 15) => { let s = ''; for (let k = -12; k < 14; k++) for (let m = -5; m < 6; m++) { const x = (k + 4 * m) * u, y = k * u; s += R(x, y, 2 * u, u, c) + R(x, y + u, u, 2 * u, c); } return `<g transform="translate(100 65) rotate(45)">${s}</g>`; };
  const basin = P('M112 74h44c0 14-8 20-22 20s-22-6-22-20zM134 94v14M134 74V62h8', 'pc');
  const bath = P('M14 82h74v8c0 10-6 14-14 14H28c-8 0-14-4-14-14z', 'pc');
  const pan = (y, foot) => P(`M100 ${y}h42c0 14-10 20-24 20h-18z`, 'pc') + R(98, y - 5, 46, 5, 'pc', 2) + (foot ? P(`M102 ${y + 20}h20l3 ${108 - y - 20}h-23z`, 'pc') : '');
  const socket = (x, y) => R(x, y, 28, 18, 'pc', 2) + C(x + 9, y + 10, 2.2, 'pk') + C(x + 19, y + 10, 2.2, 'pk');
  const units = (x, w) => R(x, 78, w, 30, 'pc') + P(`M${x + w / 2} 78v30`, 'pl') + R(x - 3, 72, w + 6, 6, 'ps');
  const plan = R(0, 0, 200, 130, 'pw') + R(30, 12, 140, 106, 'pp');
  const doorway = '<path d="M80 118h40" class="gap"/>';

  const DRAW = {
    layout: { one: () => plan + R(30, 12, 140, 24, 'pa'), galley: () => plan + R(30, 12, 140, 24, 'pa') + R(30, 94, 140, 24, 'pa'), l: () => plan + P('M30 12h140v24H54v82H30z', 'pa'), u: () => plan + P('M30 12h140v106h-24V36H54v82H30z', 'pa'), island: () => plan + R(30, 12, 140, 24, 'pa') + R(66, 64, 68, 26, 'pa', 2) },
    toilet: { floor: () => room() + R(82, 42, 18, 40, 'pc', 2) + pan(76, true), back: () => room() + R(56, 34, 42, 74, 'pa') + R(70, 42, 14, 8, 'pc', 2) + pan(76, true), hung: () => room() + R(56, 34, 42, 74, 'pa') + R(70, 42, 14, 8, 'pc', 2) + pan(70, false) },
    shower: {
      level: () => room() + P('M62 22h20v6', 'pl2') + R(72, 28, 20, 4, 'ps', 1) + R(136, 16, 4, 92, 'pg') + R(84, 112, 30, 4, 'pk', 1),
      tray: () => room() + P('M62 22h20v6', 'pl2') + R(72, 28, 20, 4, 'ps', 1) + R(136, 12, 4, 86, 'pg') + R(50, 98, 94, 10, 'pc', 2),
      bath: () => room() + P('M44 18h18v6', 'pl2') + R(52, 24, 20, 4, 'ps', 1) + R(96, 18, 4, 54, 'pg') + P('M36 72h128v12c0 14-8 20-20 20H56c-12 0-20-6-20-20z', 'pc') + P('M54 104v4M146 104v4', 'pl2')
    },
    sockets: { low: () => room(112) + R(0, 98, 200, 14, 'pc') + socket(86, 76), mid: () => room(112) + R(0, 98, 200, 14, 'pc') + socket(86, 40) + P('M60 60v50M55 60h10M55 110h10', 'pl') + '<text x="50" y="88" text-anchor="end">45cm</text>' },
    lights: {
      pendant: () => room() + R(0, 0, 200, 8, 'pc') + P('M100 8v26', 'pl') + P('M80 54l8-20h24l8 20z', 'pa') + P('M82 54h36l22 54H60z', 'glow'),
      spots: () => room() + R(0, 0, 200, 8, 'pc') + [34, 78, 122, 166].map(x => R(x - 7, 8, 14, 4, 'ps', 1) + P(`M${x - 6} 12h12l12 96h-36z`, 'glow')).join(''),
      wall: () => room() + R(0, 0, 200, 8, 'pc') + [50, 150].map(x => P(`M${x - 8} 44h16l14-36h-44z`, 'glow') + P(`M${x - 8} 62h16l14 46h-44z`, 'glow') + R(x - 8, 44, 16, 18, 'pa', 3)).join('')
    },
    pipes: { hidden: () => room() + basin.replace('M134 94v14', ''), boxed: () => room() + basin.replace('M134 94v14', '') + R(0, 90, 200, 18, 'pa'), show: () => room() + basin.replace('M134 94v14', '') + P('M134 94v6c0 4 6 4 6 0M0 98h122M0 103h126', 'pipe') },
    door: {
      left: () => plan + doorway + P('M80 118V78', 'pd') + P('M80 78a40 40 0 0 1 40 40', 'pl'), right: () => plan + doorway + P('M120 118V78', 'pd') + P('M120 78a40 40 0 0 0-40 40', 'pl'),
      out: () => R(0, 0, 200, 130, 'pw') + R(30, 6, 140, 74, 'pp') + '<path d="M80 80h40" class="gap"/>' + P('M80 80v40', 'pd') + P('M80 120a40 40 0 0 0 40-40', 'pl'), slide: () => plan + doorway + P('M112 112h42', 'pd') + P('M76 104h28m-6-5 6 5-6 5', 'pl')
    },
    cupboards: { gap: () => room() + units(30, 140) + R(30, 22, 140, 30, 'pa') + P('M100 22v30', 'pl'), top: () => room() + units(30, 140) + R(30, 0, 140, 52, 'pa') + P('M100 0v52', 'pl'), shelf: () => room() + units(30, 140) + R(30, 28, 140, 4, 'pa') + R(30, 50, 140, 4, 'pa') + R(46, 16, 12, 12, 'pc') + R(64, 12, 8, 16, 'pc') + C(138, 45, 5, 'pc') + C(150, 45, 5, 'pc') },
    behind: { upstand: () => room() + R(17, 62, 166, 10, 'pa') + units(20, 160), tiles: () => room() + grid(17, 24, 166, 48, 24, 12, 12) + units(20, 160), panel: () => room() + R(17, 14, 166, 58, 'pa') + units(20, 160) },
    tiled: { splash: () => room() + grid(8, 60, 84, 48, 12, 12) + grid(106, 38, 60, 36, 12, 12) + bath + basin, half: () => room() + grid(0, 48, 200, 60, 12, 12) + bath + basin, full: () => room() + grid(0, 0, 200, 108, 12, 12) + bath + basin },
    pattern: { brick: () => grid(0, 0, 200, 130, 40, 20, 20), grid: () => grid(0, 0, 200, 130, 40, 20), upright: () => grid(0, 0, 200, 130, 18, 44), herring: () => herring('pt') },
    grout: { match: () => grid(0, 0, 200, 130, 40, 26, 20, 'pt soft'), dark: () => grid(0, 0, 200, 130, 40, 26, 20, 'pt hard') },
    edge: { metal: () => R(0, 0, 200, 130, 'pw') + grid(0, 0, 120, 130, 40, 26) + R(120, 0, 5, 130, 'ps'), round: () => R(0, 0, 200, 130, 'pw') + grid(0, 0, 120, 130, 40, 26) + R(118, -6, 16, 142, 'pc', 8), none: () => R(0, 0, 200, 130, 'pw') + grid(0, 0, 120, 130, 40, 26) },
    boards: { away: () => plan + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => R(30 + i * 14, 12, 14, 106, 'pb')).join('') + doorway, across: () => plan + [0, 1, 2, 3, 4, 5, 6, 7].map(i => R(30, 12 + i * 13.25, 140, 13.25, 'pb')).join('') + doorway, herring: () => herring('pb', 13) + P('M0 0h200v130H0zM30 12v106h140V12z', 'pw hole') + P('M30 12h140v106H30z', 'pl') + doorway },
    join: {
      through: () => R(0, 0, 200, 130, 'pw') + [0, 1, 2, 3, 4, 5, 6].map(i => R(10, 16 + i * 14, 180, 14, 'pb')).join('') + R(94, 16, 12, 28, 'pw') + R(94, 86, 12, 28, 'pw'),
      strip: () => R(0, 0, 200, 130, 'pw') + [0, 1, 2, 3, 4, 5, 6].map(i => R(10, 16 + i * 14, 88, 14, 'pb')).join('') + grid(102, 16, 88, 98, 22, 24.5) + R(94, 16, 12, 28, 'pw') + R(94, 86, 12, 28, 'pw') + R(96, 44, 8, 42, 'ps')
    },
    skirting: {}
  };
  // Skirting only reads clearly from the end, so its shape is drawn cut through.
  const cut = { square: 'M70 40h16v64H70z', round: 'M70 40h4c8 0 12 5 12 12v52H70z', shaped: 'M70 32h5c0 7 8 6 8 14 0 5 5 5 5 11v47H70z' };
  for (const k of Object.keys(cut)) DRAW.skirting[k] = () => R(0, 0, 200, 130, 'pw') + R(40, 0, 30, 130, 'ps') + R(70, 104, 130, 26, 'pf') + P(cut[k], 'pa');

  // A blank room, for a choice that isn't settled or that someone wrote themselves.
  const blank = () => room() + P('M84 52c0-20 32-20 32 0 0 12-16 12-16 24M100 86v2', 'pq');
  const own = () => room() + P('M66 34h68v52H92l-14 12V86H66zM78 50h44M78 62h44M78 74h26', 'pn');
  const svg = (choice, option) => `<svg viewBox="0 0 200 130" class="pic" aria-hidden="true">${(DRAW[choice]?.[option] || (CHOICES[choice] ? blank : own))()}</svg>`;
  return { CHOICES, SOURCES, ROOMS: ['Kitchen', 'Bathroom', 'Living room', 'Bedroom', 'Hall'], svg, has: (c, o) => !!DRAW[c]?.[o] };
})();
if (typeof module === 'object') module.exports = Pictures;
