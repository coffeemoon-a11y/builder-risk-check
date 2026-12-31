// What "finished" looks like for common stages, so a homeowner can judge before they pay.
// Every point comes from a linked source, except the ones listed as ours in the "other" stage.
// The finish standards were written for new homes. They are a fair guide for other work, not a contract term.
const Finished = (() => {
  const S = {
    which: ['Which?: extension timeline', 'https://www.which.co.uk/reviews/extensions/article/extensions/building-an-extension-timeline-aTWVq0M25bcC'],
    luton: ['Luton Council: inspection stages for extensions', 'https://www.luton.gov.uk/planning-building-control/building-control/building-control-inspection-schedule/extensions-house-shop-or-office'],
    belfast: ['Belfast City Council: site inspections', 'https://www.belfastcity.gov.uk/siteinspections'],
    midlothian: ['Midlothian Council: completion certificates', 'https://www.midlothian.gov.uk/buildingstandards/completion'],
    approval: ['GOV.UK: building regulations approval', 'https://www.gov.uk/building-regulations-approval/how-to-apply'],
    scheme: ['GOV.UK: competent person schemes', 'https://www.gov.uk/building-regulations-approval/use-a-competent-person-scheme'],
    portal: ['Planning Portal: electrical certificates', 'https://www.planningportal.co.uk/permission/common-projects/electrics/building-regulations-checking-for-safety'],
    nhbc9: ['NHBC Standards 2024, chapter 9: finishes', 'https://nhbc-standards.co.uk/nhbc-standards-2024-chapter-9'],
    nhbcList: ['NHBC: new home checklist', 'https://www.nhbc.co.uk/kontentdocuments/246863f4-4794-4159-af1b-683d4e02ba93/view-the-new-home-checklist.pdf'],
    labc: ['LABC Warranty: snagging checklist', 'https://www.labcwarranty.co.uk/hubfs/Homeowner%20page%20docs/snagging-checklist-for-new-homes.pdf?hsLang=en'],
    fixes: ['Homebuilding & Renovating: first fix and second fix', 'https://www.homebuilding.co.uk/structure/first-fix-vs-second-fix'],
    firstElec: ['Checkatrade: first fix electrics', 'https://www.checkatrade.com/blog/planning-guides/first-fix-electrics'],
    roof: ['NFRC: advice for homeowners', 'https://www.nfrc.co.uk/find-a-member/choosing-a-roofing-contractor/homeowners.html']
  };

  // look: what you can see for yourself. inspect: building control should see it before it is covered. papers: which certificates apply.
  const KINDS = {
    ground: { label: 'Groundwork and drains', match: /ground|foundation|footing|drain|excavat/, inspect: 'Building control saw the foundations, damp-proof course and drains before they were covered, if the job needs approval',
      look: ['New drains have been tested', 'Manhole covers are level with the ground around them and fit properly'], src: ['luton', 'nhbcList'] },
    shell: { label: 'Walls and structure', match: /walls? (and|&) roof|\bshell|brick|block ?work|superstructure|steel|structur/, inspect: 'Building control saw the structure and insulation before they were covered, if the job needs approval',
      look: ['The roof covering, windows and doors are in', 'It is watertight, with no rain getting in'], src: ['which'] },
    roof: { label: 'Roof', match: /roof|slate|gutter/, inspect: 'If half or more of the roof was replaced, a registered roofer or building control has confirmed it meets the insulation rules',
      look: ['No tiles or slates look cracked or loose', 'The lead flashings are complete and secure', 'Gutters and downpipes are fixed firmly and don’t leak in the rain'], ask: ['The written guarantee, and whether insurance backs it if the firm closes'], src: ['labc', 'roof'], ownInspect: true },
    windows: { label: 'Windows and outside doors', match: /window|glazing|patio door|bi-?fold/, inspect: 'If windows were replaced, a registered installer or building control has confirmed they meet the rules',
      look: ['They open, close and lock, and you have the keys', 'It is watertight, with no rain getting in'], src: ['labc', 'which', 'scheme'], ownInspect: true },
    first: { label: 'First fix, before plastering', match: /first[ -]?fix|1st[ -]?fix/, inspect: 'It was watertight, and building control had approved the structure, before first fix began',
      look: ['Cables and the boxes for sockets and switches are in', 'Water, waste and heating pipes are in', 'Stud walls and door linings are in', 'Every socket, switch, light and tap is where you want it. Moving them after plastering costs more'], ask: ['Nothing yet for the electrics. The certificate comes after second fix, once the whole job is tested'], src: ['fixes', 'firstElec'], ownInspect: true },
    plaster: { label: 'Plastering', match: /plaster|skim|dry ?lin/,
      look: ['It is smooth, and neat around sockets, switches and pipes', 'No board joints or nail fixings show through', 'It looks even from 2 metres away in daylight, without shining a light along it', 'A 2 metre straight edge shows no dip or bump of more than 3mm', 'Any cracks are only where walls, floors and ceilings meet, and under 2mm wide'], src: ['labc', 'nhbc9'] },
    second: { label: 'Second fix, after plastering', match: /second[ -]?fix|2nd[ -]?fix/, electric: true,
      look: ['Every light and socket works', 'Doors open and shut properly, with an even gap around them', 'Radiators are fixed firmly and don’t leak', 'Skirting and door frames are fitted'], src: ['labc', 'nhbcList', 'fixes'] },
    kitchen: { label: 'Kitchen', match: /kitchen|worktop/, electric: true,
      look: ['Units, worktops and appliances are clean and undamaged', 'All doors and drawers open properly', 'Worktops are level where they meet', 'There is flexible sealant where tiles meet the units', 'Nothing leaks under the sink or behind the appliances'], src: ['labc', 'nhbc9'] },
    bathroom: { label: 'Bathroom and tiling', match: /bath|shower|toilet|\bwc\b|tiling|tiles/, electric: true,
      look: ['Tiles are fully grouted and none sound hollow when tapped', 'Tile joints are straight and line up', 'There is flexible sealant in the corners and around the bath, shower and basin', 'Taps, shower and toilet work, and nothing leaks', 'The extractor fan works'], src: ['labc', 'nhbc9', 'nhbcList'] },
    paint: { label: 'Painting', match: /paint|decorat/,
      look: ['It is reasonably smooth, with no nail holes, cracks or splits', 'It looks even from 2 metres away in daylight', 'New plaster has had at least two coats'], src: ['nhbc9'] },
    end: { label: 'The end of the whole job', match: /snag|completion|handover|final/, electric: true, complete: true,
      look: ['Every fault on your list has been put right', 'Every light and socket works', 'Nothing leaks under sinks, basins, toilets or appliances', 'Windows, doors and locks work, and you have the keys'], src: ['labc'] },
    other: { label: 'Something else', match: /(?!)/,
      look: ['You both agreed in writing what this stage includes', 'You have looked at it together', 'You have dated photos, including anything that will be covered up'], src: [] }
  };

  const COMPLETE = {
    ew: ['The completion certificate from building control, if the job needed approval. It usually comes within 8 weeks', 'approval'],
    sc: ['The accepted completion certificate, if the job needed a building warrant. Using a new extension without one is an offence', 'midlothian'],
    ni: ['The completion paperwork from building control, if the job needed approval', 'belfast']
  };
  const INSPECT = { ew: 'luton', ni: 'belfast' };

  const kindOf = name => { const n = String(name || '').toLowerCase(); return Object.keys(KINDS).find(k => KINDS[k].match.test(n)) || ''; };

  function checklist(kind, nation) {
    const k = KINDS[kind]; if (!k) return null;
    const at = COMPLETE[nation] ? nation : 'ew', src = [...k.src], ask = [...(k.ask || [])];
    const look = [...k.look];
    // Scotland works through a building warrant, so its paperwork is listed instead of the inspections.
    if (k.inspect && !k.ownInspect && at === 'sc') { ask.push(COMPLETE.sc[0]); src.push('midlothian'); }
    else if (k.inspect) { look.push(k.inspect); if (!k.ownInspect) src.push(INSPECT[at]); }
    if (k.electric) {
      if (at === 'ew') { ask.push('The electrical certificate. For larger work, a building regulations certificate should also come within 30 days'); src.push('portal'); }
      else ask.push('The certificates for any electrical or gas work');
    }
    if (k.complete) { ask.push(COMPLETE[at][0]); src.push(COMPLETE[at][1]); if (at === 'ew') { ask.push('The installer’s certificate for new windows or a boiler, within 8 weeks'); src.push('scheme'); } }
    return { label: k.label, look, ask, sources: [...new Set(src)].map(x => S[x]) };
  }

  function message(name, points) {
    const work = name ? `the “${name}” stage` : 'this stage';
    return ['Hello,', '', `Before I pay for ${work}, could we look at these points together?`, '', ...points.map(p => '- ' + p), '', 'Please let me know when suits you.', '', 'Thank you'].join('\n');
  }
  return { KINDS, SOURCES: S, kindOf, checklist, message };
})();
if (typeof module === 'object') module.exports = Finished;
