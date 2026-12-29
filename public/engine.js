// Builder risk check: the rules.
//
// assess(deal) is a pure function: same answers in, same result out, no network and no AI.
// The web page, the tests and any future tool all call this one file.
// Thresholds marked JUDGEMENT are product decisions, not law. Change them here and re-run the tests.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RiskEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LIMITS = {
    aheadHigh: 0.25,   // JUDGEMENT: paid ahead by a quarter of the price. Borrowed from the 25% deposit ceiling Citizens Advice gives.
    aheadMedium: 0.10, // JUDGEMENT
    mediumsForHigh: 3, // JUDGEMENT: three separate medium signs together count as high
    unknownsForUnsure: 3, // JUDGEMENT: with this many checks missing, never say "low"
    youngMonths: 24,   // JUDGEMENT
    bigPayment: 0.25   // JUDGEMENT: ask to see insurance again before a payment this large
  };

  const SOURCES = {
    caBefore: ['Citizens Advice: before you get work done', 'https://www.citizensadvice.org.uk/consumer/getting-home-improvements-done/before-you-get-building-work-done/'],
    caBeforeSc: ['Citizens Advice Scotland: before you get work done', 'https://www.citizensadvice.org.uk/scotland/consumer/getting-home-improvements-done/before-you-get-work-done-on-your-home-s/'],
    caProblem: ['Citizens Advice: problems with building work', 'https://www.citizensadvice.org.uk/consumer/getting-home-improvements-done/problem-with-home-improvements/'],
    caCancel: ['Citizens Advice: cancelling building work', 'https://www.citizensadvice.org.uk/consumer/getting-home-improvements-done/cancelling-building-or-decorating-work/'],
    ni: ['nidirect: home maintenance and repairs', 'https://www.nidirect.gov.uk/articles/home-maintenance-and-repairs'],
    cra: ['Consumer Rights Act 2015, sections 49 to 57', 'https://www.legislation.gov.uk/ukpga/2015/15/part/1/chapter/4'],
    ccr: ['Consumer Contracts Regulations 2013, regulation 36', 'https://www.legislation.gov.uk/uksi/2013/3134/regulation/36/made?view=plain'],
    s75: ['Consumer Credit Act 1974, section 75', 'https://www.legislation.gov.uk/ukpga/1974/39/section/75'],
    jaevee: ['Jaevee Homes v Fincham [2025] EWHC 942 (TCC)', 'https://www.hilldickinson.com/insights/articles/court-finds-informal-whatsapp-messages-led-binding-agreement'],
    email: ['Harper James: are emails enforceable contracts?', 'https://harperjames.co.uk/article/are-emails-enforceable-contracts/'],
    scots: ['Scottish Parliament: what are contracts?', 'https://www.parliament.scot/chamber-and-committees/research-prepared-for-parliament/research-briefings/2025/10/14/sb-2550/what-are-contracts-and-contract-law'],
    trusted: ['HomeOwners Alliance: Trusted Payments', 'https://hoa.org.uk/advice/guides-for-homeowners/for-owners/trusted-payments/'],
    hire: ['Which? Trusted Traders: hiring a builder', 'https://trustedtraders.which.co.uk/articles/how-to-hire-guide-builders/'],
    s106: ['Gowling WLG on RBH v James [2026] EWCA Civ 511', 'https://gowlingwlg.com/en/insights-resources/articles/2026/no-place-like-home'],
    bank: ['Which?: why your bank might not refund you', 'https://www.which.co.uk/news/article/scammed-by-a-rogue-trader-why-your-bank-might-not-refund-you-ajuL08Z3FImj'],
    court: ['Which?: small claims court', 'https://www.which.co.uk/consumer-rights/advice/how-to-use-the-small-claims-court-avaeF3Q5CcZt'],
    ch: ['Companies House: search the register', 'https://find-and-update.company-information.service.gov.uk/']
  };

  const NATIONS = {
    ew: { name: 'England or Wales', claim: 10000, court: 'small claims track', help: 'Citizens Advice consumer helpline, 0808 223 1133' },
    sc: { name: 'Scotland', claim: 5000, court: 'simple procedure', help: 'Advice Direct Scotland, 0808 164 6000 or consumeradvice.scot' },
    ni: { name: 'Northern Ireland', claim: 5000, court: 'small claims process', help: 'Consumerline, 0300 123 6262' }
  };

  // The points a building agreement should settle. The page's document reader looks for the same list.
  const TERMS = [
    ['price', 'The total price, and whether VAT is included'],
    ['scope', 'What work is included'],
    ['stages', 'Which finished stage each payment is for'],
    ['dates', 'Start and finish dates, and what happens if they slip'],
    ['changes', 'Extra work needs a written price first'],
    ['snagging', 'Money held back until defects are fixed'],
    ['insurance', 'What insurance and guarantees the builder has'],
    ['disputes', 'How a dispute will be settled']
  ];

  const num = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
  const gbp = n => '£' + Math.round(n).toLocaleString('en-GB');

  // How much has been paid for, how much is finished, and the gap between them.
  function money(deal) {
    const stages = (deal.stages || []).map(s => {
      const price = num(s.price), done = Math.min(100, num(s.done));
      return { name: String(s.name || 'Unnamed stage'), price, paid: num(s.paid), done, finished: price * done / 100 };
    });
    const sum = k => stages.reduce((t, s) => t + s[k], 0);
    const price = sum('price'), paid = sum('paid'), finished = sum('finished');
    const ahead = Math.max(0, paid - finished);
    return { stages, price, paid, finished, ahead, aheadShare: price ? ahead / price : 0, due: Math.max(0, finished - paid), left: Math.max(0, price - paid) };
  }

  function findSigns(deal, m) {
    const out = [], unknown = [];
    const c = deal.company || {}, b = deal.behaviour || {}, terms = deal.terms || {};
    const sign = (id, level, title, evidence, why) => out.push({ id, level, title, evidence, why });

    // 1. Money against finished work: the main signal, because it works with or without a deposit.
    if (!m.price) unknown.push('The price of each stage');
    else if (m.aheadShare >= LIMITS.aheadHigh || m.aheadShare >= LIMITS.aheadMedium) {
      sign('paid-ahead', m.aheadShare >= LIMITS.aheadHigh ? 'high' : 'medium', 'You have paid for work that is not finished',
        `Paid ${gbp(m.paid)}, finished work worth ${gbp(m.finished)}. You are ${gbp(m.ahead)} ahead, ${Math.round(m.aheadShare * 100)}% of the price.`,
        'This is roughly what you could lose if the builder stopped today, before the extra cost of hiring someone new.');
    }
    // How the payments are set up. Homeowners who paid ahead often describe these patterns.
    if (deal.timing === 'dates') sign('date-payments', 'medium', 'Payments follow the calendar, not the work', 'You said payments are due on set dates.', 'If the work slips, you keep paying anyway. That is how people end up paid ahead without noticing.');
    else if (deal.timing === 'before') sign('before-payments', 'medium', 'Each stage is paid for before it starts', 'You said payments are due before the work.', 'You are always paid ahead by one stage, so the size of each stage is what you could lose.');
    else if (deal.timing !== 'finished') unknown.push('When each payment is due');
    // Missing materials are part of the money paid ahead, so they do not count twice.
    if (deal.materials === 'waiting') sign('materials', m.aheadShare >= LIMITS.aheadMedium ? 'note' : 'medium', 'Materials paid for have not arrived', 'You said some have not arrived.', 'Late deliveries are common. The worry is money taken for an order that was never placed.');
    if (deal.extras === 'unpriced') sign('extras', 'medium', 'Extra work with no written price', 'You said some extra work had no written price.', 'The final bill can grow without you agreeing to it.');
    if (b.stopped) {
      const owed = m.ahead > 0;
      sign('stopped', owed ? 'high' : 'medium', 'The builder has stopped turning up',
        owed ? `Work has stopped while you are ${gbp(m.ahead)} ahead.` : m.price ? 'Work has stopped, though you have not paid ahead.' : 'Work has stopped. Add the price and what you have paid to see how far ahead you are.',
        'Set a date in writing for the work to restart, and keep a dated record.');
    }
    if (b.asksEarly) sign('asks-early', 'medium', 'Asked for money before the stage was finished', 'You said the builder asked for a payment early.', 'It can mean your money is funding another job, though there may be an ordinary reason such as a materials order.');
    if (b.pressure) sign('pressure', 'medium', 'Pressure to decide or pay quickly', 'You said you were rushed.', 'Pressure leaves no time to check references or read terms.');
    if (b.missedDays) sign('missed-days', 'medium', 'Missed days without telling you', 'You said days were missed with no explanation.', 'It matters most when payments are running ahead of work.');
    if (b.slowReplies) sign('slow-replies', 'note', 'Slower replies than before', 'You said replies have slowed.', 'Weak on its own. Watch whether it comes with missed days.');
    if (b.noAddress) sign('no-address', 'medium', 'No proper address, or only a mobile number', 'You said you do not have a full address.', 'You need a name and address to take a claim to court.');

    // 2. The agreement.
    if (deal.contract === 'none') sign('no-agreement', 'medium', 'Price and work not agreed yet', 'You said nothing is settled.', 'Without an agreed price, the law only says it must be reasonable, which is hard to argue about later.');
    else if (deal.contract === 'verbal') sign('verbal', 'medium', 'The agreement is only spoken', 'You said nothing is in writing.', 'A spoken agreement can still be a contract. Proving what was agreed is the hard part.');
    else if (deal.contract === 'messages' || deal.contract === 'signed') {
      // Payments by date and "no stages agreed" are the same fact, so only one of them counts.
      const timed = deal.timing === 'dates' || deal.timing === 'before';
      const missing = TERMS.filter(t => terms[t[0]] === 'no').map(t => t[1]);
      if (terms.price === 'no' || terms.scope === 'no' || (terms.stages === 'no' && !timed))
        sign('key-terms', 'medium', 'The agreement leaves out something important', 'Missing: ' + missing.join('; ') + '.', 'Price, scope and what each payment is for are the points most disputes turn on.');
      else if (missing.length) sign('some-terms', 'note', 'A few points are not covered', 'Missing: ' + missing.join('; ') + '.', 'Add them in one message while things are friendly.');
      const unchecked = TERMS.filter(t => !terms[t[0]] || terms[t[0]] === 'unknown').length;
      if (unchecked) unknown.push(`${unchecked} ${unchecked === 1 ? 'point' : 'points'} in your agreement`);
    } else unknown.push('Whether anything is agreed in writing');

    // 3. The company record.
    if (deal.trader === 'company') {
      if (c.status === 'insolvent') sign('insolvent', 'high', 'The company is in an insolvency process', 'Company status entered or found: insolvency.', 'Money paid now may be very hard to get back. Get advice before paying anything.');
      else if (c.status === 'dissolved') sign('dissolved', 'high', 'The company no longer exists', 'Company status entered or found: dissolved.', 'A dissolved company cannot make a contract. Ask exactly who you are dealing with.');
      else if (c.status !== 'active') unknown.push('The company’s status at Companies House');
      if (c.overdue === 'yes') sign('overdue', 'medium', 'Accounts or confirmation statement overdue', 'Marked overdue on the public register.', 'It can be simple disorganisation, or a sign of money trouble.');
      else if (c.overdue !== 'no') unknown.push('Whether the company’s accounts are up to date');
      if (c.closed === 'yes') sign('directors', 'medium', 'A director ran companies that went into insolvency', c.closedDetail || 'Found on the director’s public list of appointments.', 'Companies fail for ordinary reasons. Repeated failures with unfinished jobs are the concern, so ask about it.');
      else if (c.closed !== 'no') unknown.push('The directors’ other companies');
      if (c.months !== '' && c.months != null && Number(c.months) < LIMITS.youngMonths)
        sign('young', 'note', 'A young company', `Set up about ${Number(c.months)} months ago.`, 'New is not bad, but there is less record to check, so references matter more.');
    } else if (deal.trader === 'sole') {
      sign('sole', 'note', 'A sole trader has no Companies House record', 'You said the builder is a sole trader.', 'That is common and not a warning. It does mean references, a home address and insurance matter more.');
    } else unknown.push('Whether the builder is a company or a sole trader');

    // 4. Other checks.
    if (deal.references === 'no') sign('references', 'medium', 'Would not give references', 'You said references were refused.', 'Citizens Advice says to be wary of a trader who refuses them.');
    else if (deal.references !== 'yes') unknown.push('References from recent customers');
    if (deal.insurance === 'no') sign('insurance', 'medium', 'No proof of public liability insurance', 'You said no proof was shown.', 'Without it, damage to your home or a neighbour’s may come down to what the builder can pay.');
    else if (deal.insurance !== 'yes') unknown.push('Public liability insurance');
    if (deal.pay === 'cash') sign('cash', 'medium', 'Paying in cash', 'You said payments are in cash.', 'There is no card protection, and no bank record unless you get receipts.');

    return { signs: out, unknown };
  }

  function level(signs, unknown) {
    const n = l => signs.filter(s => s.level === l).length;
    if (n('high')) return ['high', n('high') === 1 ? 'One serious warning sign was found.' : `${n('high')} serious warning signs were found.`];
    if (n('medium') >= LIMITS.mediumsForHigh) return ['high', `${n('medium')} separate warning signs add up.`];
    if (n('medium')) return ['medium', n('medium') === 1 ? 'One warning sign needs sorting out.' : 'Two warning signs need sorting out.'];
    if (unknown.length >= LIMITS.unknownsForUnsure) return ['unsure', `No warning signs, but ${unknown.length} things have not been checked.`];
    return ['low', 'No serious warning signs in what you entered.'];
  }

  // One sentence under the result. The most urgent fact comes first, and it never contradicts the level.
  function headline(lvl, reason, m, signs) {
    const urgent = ['insolvent', 'dissolved', 'stopped'].map(id => signs.find(s => s.id === id && (s.level === 'high' || !m.price))).find(Boolean);
    if (urgent) return `${urgent.title}.${m.ahead ? ` You are ${gbp(m.ahead)} ahead of the work.` : ''}`;
    const ahead = signs.find(s => s.id === 'paid-ahead');
    if (ahead && (ahead.level === 'high' || lvl === 'medium')) return 'You have paid for more than has been built.';
    if (m.ahead && lvl !== 'high') return `${reason} You are ${gbp(m.ahead)} ahead, which is under ${LIMITS.aheadMedium * 100}% of the price.`;
    return reason;
  }

  function protect(deal, m, signs) {
    const has = id => signs.some(s => s.id === id), out = [], n = NATIONS[deal.nation] || NATIONS.ew;
    // say is a short message the homeowner can copy and send for that step.
    const step = (id, when, title, body, src, say) => out.push({ id, when, title, body, sources: src.map(k => SOURCES[k]), ...(say ? { say } : {}) });
    const behind = m.stages.filter(s => s.paid > s.finished).sort((a, b) => (b.paid - b.finished) - (a.paid - a.finished))[0];
    const work = behind && behind.name !== 'Unnamed stage' ? `the “${behind.name}” stage` : 'the work I have already paid for';
    const before = deal.nation === 'sc' ? 'caBeforeSc' : deal.nation === 'ni' ? 'ni' : 'caBefore';

    if (has('insolvent') || has('dissolved')) step('stop-company', 'now', 'Pay nothing more until you know who you are dealing with',
      `Ask for the exact legal name on your agreement and check it on the register. Then get advice from ${n.help}.`, ['ch']);
    if (has('stopped')) step('restart', 'now', 'Write to the builder with a clear deadline',
      'List what is unfinished and give a reasonable date to return. Take dated photos. You usually have to give the builder a chance to put things right before you bring someone else in.', ['caProblem'],
      'Hello, work on my home has stopped and some of it is unfinished: ________. Please tell me in writing when you will be back, and finish it by ________. I am keeping dated photos and notes.');
    // Section 75 looks at the price of the item or contract, so the whole price is used here.
    if (has('stopped') && deal.pay === 'credit' && m.price > 100 && m.price <= 30000) step('card-claim', 'now', 'Ask your credit card company about a claim',
      'For a price over £100 and up to £30,000, the card company can be liable with the builder if the contract is broken, even if you paid only part by card. Send it your agreement, a list of payments and your dated photos.', ['s75']);
    // Nothing left to pay means advice about future payments no longer helps.
    const complete = m.price > 0 && m.finished >= m.price, payable = !m.price || m.left > 0;
    if (m.ahead > 0) step('catch-up', 'now', `Ask for the work to catch up before the next payment`,
      `Finished work is ${gbp(m.ahead)} behind what you have paid. Propose in writing that the next payment follows a named finished stage. If your agreement says a payment is already due, get advice before you refuse it, because holding it back could put you in breach.`, [before],
      `Hello, before the next payment I would like ${work} to be finished, and for us to look at it together. Can you tell me when that will be?`);
    else if (complete) step('wrap-up', 'now', payable ? 'Check for faults before you make the last payment' : 'List any faults and collect the certificates',
      'Look round together and write down anything that is not right. If work was not done properly, you can ask for it to be put right, and you usually have to give the builder that chance first. Ask for every certificate and guarantee in writing.', ['caProblem', 'cra'],
      'Hello, now that the work is finished, could we look round together and agree a list of anything that needs putting right? Please also send me the certificates and guarantees for the job.');
    else if (m.price) step('stages', 'now', 'Keep paying only for finished stages',
      `You are not paid ahead, which is the strongest protection you have. ${m.due > 0 ? `Finished work not yet paid for comes to ${gbp(m.due)}. ` : ''}Look at each stage before you release its payment.`, [before]);

    if (payable && (has('date-payments') || has('before-payments'))) step('retime', 'now', 'Ask to tie each payment to a finished stage',
      'Suggest a short list of stages, with the price of each, paid once you have both looked at the finished work. Agree the change in writing.', [before],
      'Hello, I would like each payment to follow a finished stage, once we have both looked at it. Could you send me a short list of the stages that are left, with a price for each?');
    if (has('materials')) step('materials', 'now', 'Ask for proof of the order',
      'Ask for the supplier’s order confirmation or receipt, and the delivery date. For later materials, offer to buy them yourself, so that you own them if something goes wrong.', ['caBefore'],
      'Hello, could you send me the supplier’s order confirmation or receipt for the materials I have paid for, and the delivery date?');
    if (has('extras')) step('extras', 'now', 'Get a written price for the extra work',
      'Ask what each extra costs and what it includes, and agree it in writing before any more is done.', [before],
      'Hello, could you send me a written price for the extra work, and what it includes, before any more of it is done?');
    const next = m.stages.reduce((t, s) => Math.max(t, s.price - s.paid), 0);
    if (deal.insurance === 'yes' && m.price && next / m.price >= LIMITS.bigPayment) step('insurance-again', 'now', 'Check the insurance will last until the work ends',
      `You have a payment of up to ${gbp(next)} still to come. Look at the end date on the certificate before you pay it, and ask for a new one if it runs out first.`, ['caBefore'],
      'Hello, could you send me your current public liability insurance certificate? I would like to check it covers the rest of the job.');

    if (deal.contract !== 'signed' && !(complete && !payable)) step('write-it-down', 'now', deal.contract === 'messages' ? 'Pull your messages into one clear agreement' : 'Get the agreement in writing',
      'Send the message below and ask the builder to reply “agreed”. A signed contract is better for a large job.', [before],
      draftMessage(deal, m));
    if (payable && deal.pay !== 'credit') step('credit', 'now', 'Put at least part of the price on a credit card',
      m.price > 30000
        ? 'If one item or contract costs more than £100 and up to £30,000, the card company can be liable with the builder, even if you paid only part by card. Your total is above £30,000, so a single contract for the whole job would fall outside section 75. Pay the builder directly, not through a middleman.'
        : 'For a price over £100 and up to £30,000, the card company can be liable with the builder, even if you paid only part by card. Pay the builder directly, not through a middleman.', ['s75']);
    if (deal.pay === 'transfer' || deal.pay === 'cash') step('bank', 'know', 'Do not count on the bank to refund a bad job',
      'Banks often treat a builder who did some of the work as a civil dispute, which falls outside the refund rules for payment scams.', ['bank']);
    if (m.price && payable && deal.pay !== 'trusted') step('trusted', 'now', 'Consider a staged payment service',
      `Trusted Payments releases money stage by stage and includes a warranty of up to £20,000 with conditions. ${m.price > 20000 ? 'Your price is above that, so it would not cover everything. ' : ''}Fees were £45 to £79 a project plus up to £4 a payment in October 2026. The builder has to register too.`, ['trusted']);

    if (deal.where === 'home' || deal.where === 'remote') step('cancel', 'know', 'You may have 14 days to change your mind',
      'This usually applies when you agree at home, by phone or online. If the builder never told you about the right, it can last up to a year longer. If you asked for work to start early you may have to pay for what was done. Urgent repairs you called the builder out for, and made-to-measure items, are exceptions.', ['ccr', 'caCancel']);
    step('rights', 'know', 'The law protects you even if the contract says nothing',
      'Work must be done with reasonable care and skill, at a reasonable price and in a reasonable time where none was agreed. If it is not done properly you can ask for it to be redone, or for money off. A contract cannot take these rights away.', ['cra']);
    if (payable && (deal.terms || {}).snagging !== 'yes') step('snagging', 'now', 'Agree to hold back a little at the end',
      `The Federation of Master Builders calls 2.5% for three to six months reasonable${m.price ? `, which is ${gbp(m.price * 0.025)} here` : ''}. Agree it before work starts, not when the last bill arrives.`, ['hire']);
    if (deal.nation !== 'ni' && (deal.terms || {}).disputes !== 'yes') step('dispute-clause', 'know', 'Name a way to settle disputes',
      'The fast adjudication process builders use does not apply automatically to work on your own home, so it needs to be written in if you want it. Joining an ombudsman scheme is another route to ask about.', ['s106']);
    step('claim', 'know', 'If it goes wrong',
      `In ${n.name} the ${n.court} handles claims up to ${gbp(n.claim)}. ${m.ahead > n.claim ? `The ${gbp(m.ahead)} you are ahead is already more than that. ` : ''}Before that, contact ${n.help}.`, ['court']);
    return out;
  }

  // Answers "does an email count as a contract?" for the chosen nation and situation.
  function contractAnswer(deal) {
    const scot = deal.nation === 'sc';
    return {
      title: 'Does an email confirmation count as a contract?',
      short: 'Often yes. If the builder offered a clear price for clear work and you replied accepting it, that can be a contract without any signature.',
      points: scot
        ? ['Scots law does not normally need building work to be agreed in writing.', 'There must be agreement on the essentials: who, what work, and usually the price.', 'You both have to mean it to be binding, which is normally assumed when hiring a trader.']
        : ['One side makes a clear offer and the other accepts it.', 'Each side gives something, here money for work.', 'You both mean it to be binding, and the terms are clear enough to follow.'],
      not: 'It may not be a contract if you were only asking for a quote, if key points were still open, or if either of you wrote “subject to contract”.',
      example: scot
        ? 'In a 2025 case in England, a WhatsApp message saying “Yes” was enough to form a building contract. Courts in Scotland are not bound by it.'
        : deal.nation === 'ni'
          ? 'In a 2025 case in England, a WhatsApp message saying “Yes” was enough to form a building contract. Courts in Northern Ireland are not bound by it.'
          : 'In a 2025 High Court case, a WhatsApp message saying “Yes” was enough to form a building contract, and paperwork sent later did not change it.',
      sources: (scot ? ['scots', 'jaevee'] : ['email', 'jaevee']).map(k => SOURCES[k])
    };
  }

  function draftMessage(deal, m) {
    const lines = m.stages.filter(s => s.price).map((s, i) => `${i + 1}. ${s.name === 'Unnamed stage' ? '________' : s.name}: ${gbp(s.price)}, paid once this stage is finished and we have looked at it together`);
    const settled = deal.contract === 'messages' || deal.contract === 'verbal' || deal.contract === 'signed';
    return [
      'Hello,', '',
      settled ? 'I would like to put what we agreed in one place so we both have the same record.' : 'Before we go ahead, I would like us to agree the points below.', '',
      `Total price: ${m.price ? gbp(m.price) : '________'}, including VAT: yes / no`,
      'Work included: as described in your quote dated ________', '',
      'Payments:', ...(lines.length ? lines : ['1. ________']), '',
      'Start date: ________', 'Finish date: ________', '',
      settled ? 'If we have not already settled these, I would like to add them:' : 'I would also like to agree that:',
      'Any extra work will be priced and agreed in writing before it starts.',
      `I will keep back ${m.price ? gbp(m.price * 0.025) : '2.5%'} until ________ so that any defects can be fixed.`, '',
      'Please send me your full business name and address, and a copy of your public liability insurance certificate.', '',
      'If this is right, please reply “agreed”. If anything is different from what you understood, please tell me before any more work or payments.', '',
      'Thank you'
    ].join('\n');
  }

  function assess(deal) {
    const m = money(deal);
    const { signs, unknown } = findSigns(deal, m);
    const order = { high: 0, medium: 1, note: 2 };
    signs.sort((a, b) => order[a.level] - order[b.level]);
    const [lvl, reason] = level(signs, unknown);
    return { level: lvl, reason, headline: headline(lvl, reason, m, signs), money: m, signs, unknown, steps: protect(deal, m, signs), contract: contractAnswer(deal), message: draftMessage(deal, m) };
  }

  // Guard for the AI document reader. A point counts as covered only when the passage
  // the AI quotes really appears in the homeowner's own text. Anything else is "unknown".
  function verifyReading(text, reading) {
    const flat = s => String(s).toLowerCase().replace(/[“”"‘’']/g, '').replace(/\s+/g, ' ').trim();
    const hay = flat(text), out = {};
    for (const [key] of TERMS) {
      const r = (reading && typeof reading === 'object' && reading[key]) || {}, q = flat(r.quote || '');
      if (r.found === true) out[key] = q.length >= 6 && hay.includes(q) ? { value: 'yes', quote: String(r.quote) } : { value: 'unknown', rejected: true };
      else out[key] = { value: r.found === false ? 'no' : 'unknown' };
    }
    return out;
  }

  return { assess, money, verifyReading, TERMS, LIMITS, NATIONS, SOURCES, gbp };
});
