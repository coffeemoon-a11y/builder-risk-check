# Work plan

A web app that helps UK homeowners and builders expect the same thing. They agree with pictures how the work will look, what happens if something hidden turns up, and what the bill should come to. It works on iPhone, Android and computers. A second part, the payment check, is private to the homeowner. This is general information, not legal advice.

**Status:** in development, not released yet.

## The work plan

1. The homeowner picks the rooms and chooses how each part should look from drawings, or adds a picture of their own. A plan holds up to four pictures, as small copies. Each choice says when it needs settling.
2. They send a link, on WhatsApp or any other way. The builder needs no account. They say what is included, what costs extra, and when they need each decision.
3. Before work starts, the builder can price what might turn up, such as rotten boards. The homeowner can agree a number they may do without asking.
4. If something is found, the builder sends a price and a photo. The homeowner says yes, no, or asks a question.
5. The expected total is the quote plus the extras agreed, so the final bill can be checked against it.

**The plan travels inside the link**, after the `#`, which browsers don't send to a server. Nothing is stored online. The homeowner's phone holds the main copy, and only that copy can say yes to a cost. Each plan sent has a number, so an old link says so. Each answer remembers what it was about, so changing a choice or a price asks for a new answer.

## The payment check, at `/check`

1. You enter each payment stage: its price, what you have paid, and how much is finished.
2. `public/engine.js` compares money paid with work finished. This is the main sign, and it works with or without a deposit.
3. It adds other signs: how payments are timed, missing materials, unpriced extras, the agreement, the company record and the builder's behaviour. Each sign shows its evidence.
4. It suggests steps for your UK nation, each linked to a source.

One serious sign, or three medium ones, means high risk. If too much is unchecked, it says so instead of saying "low".

## Decisions worth knowing

- **Fixed rules decide the risk, not AI.** The same answers always give the same result, and each result can be explained.
- **No accounts.** Prices and answers stay on the person's own device.
- **A person checks every comment before it appears.** A public comment that names a builder could be wrong and cause harm.
- **Comments suggest rule changes but never make them.** People may rely on the result when deciding whether to pay, so a group of comments must not be able to switch a warning off. See `src/learn.mjs`.

## The feedback board, at `/feedback`

People suggest changes, reply and vote. **Nothing shows until the moderator approves it.** At `/admin` the moderator groups similar comments, proposes a solution for people to vote on, and moves it through "being worked on" to "delivered". There are no accounts, so people see news about their own comment when they next open the app. One phone counts as one vote; clearing the browser gives a new one, so votes are a guide.

## Files

| Path | Job |
|---|---|
| `public/engine.js` | Rules, cut-offs, legal text and sources |
| `public/index.html`, `plan.js`, `plan.css` | The work plan, for the homeowner and the builder |
| `public/pictures.js` | The choices and their drawings |
| `public/share.js` | Packing a plan into a link, reading it safely, and who agreed to what |
| `public/costs.js` | Extra costs: prices, limits, decisions and totals |
| `public/app.js`, `check.html`, `style.css` | The payment check: Result, Payments, Checks and Advice |
| `public/finished.js` | What finished looks like for common stages, with sources |
| `public/copy.js` | Saving a job as a file and opening it safely |
| `public/remind.js` | A calendar reminder to look at the work before paying |
| `public/survey.js` | The survey: which question comes next, one per screen |
| `public/house.js` | The house and brick drawings |
| `public/sw.js`, `manifest.webmanifest` | Offline use and home screen install |
| `public/feedback.html`, `feedback.js`, `mine.js` | The feedback board, and news about your own comments |
| `public/admin.html`, `admin.js` | The moderator's page |
| `src/feedback.mjs`, `src/http.mjs` | The board's server side. Another app can reuse them |
| `SAFETY.md` | Online safety duties and the draft risk assessment |
| `src/worker.mjs` | Company lookup, and the way in to everything else, on Cloudflare Workers |
| `src/companies-house.mjs` | Turns company records into facts for the rules |
| `src/learn.mjs` | Turns approved comments into suggestions |
| `migrations/` | The comments database |
| `tests/` | Automated tests |
| `RELEASE.md` | How to release, check, undo and switch off |

## Run it

Needs Node 22.19 or later.

    npm install
    npm test
    echo "ADMIN_KEY=choose-at-least-20-characters" > .dev.vars
    npm run dev

Add `COMPANIES_HOUSE_KEY=...` to `.dev.vars` to try company lookup. Comments are checked at `/admin`.

## Known limits

- Sending through WhatsApp has not been tried on real phones. Links with a photo are long, about 10,000 characters.
- If the homeowner clears their browser, the plan is gone. Any link they sent can bring it back.
- On an iPhone, a plan made from the home screen is kept apart from Safari, so a builder's answer may need pasting in.
- The cut-offs are judgement. They have not been tested on real builders.
- The tests use made-up jobs. They show that the rules do what was intended, not that they predict anything.
- Company lookup has only run on made-up records, not on the live service.
- It has been tried in a phone-sized Chrome window, not yet on a real iPhone or Android phone.
- Legal content was checked against the linked sources in December 2026, not by a solicitor.
- Accessibility was checked with axe and a keyboard, not with a real screen reader or by disabled people.

The typefaces are Gabarito and Figtree, under the Open Font License in `public/fonts/OFL.txt`.
