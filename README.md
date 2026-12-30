# Builder risk check

A web app for UK homeowners. It shows whether you have paid your builder for work that is not finished, and what to do before the next payment. It works on iPhone, Android and computers, and can be added to the home screen. This is general information, not legal advice.

**Status:** in development, not released yet.

## How it works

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

## Files

| Path | Job |
|---|---|
| `public/engine.js` | Rules, cut-offs, legal text and sources |
| `public/app.js`, `index.html`, `style.css` | The four tabs: Result, Payments, Checks and Advice |
| `public/finished.js` | What finished looks like for common stages, with sources |
| `public/copy.js` | Saving a job as a file and opening it safely |
| `public/survey.js` | The survey: which question comes next, one per screen |
| `public/house.js` | The house and brick drawings |
| `public/sw.js`, `manifest.webmanifest` | Offline use and home screen install |
| `public/admin.html`, `admin.js` | Where comments are checked |
| `src/worker.mjs` | Comments and company lookup, on Cloudflare Workers |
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

- The cut-offs are judgement. They have not been tested on real builders.
- The tests use made-up jobs. They show that the rules do what was intended, not that they predict anything.
- Company lookup has only run on made-up records, not on the live service.
- It has been tried in a phone-sized Chrome window, not yet on a real iPhone or Android phone.
- Legal content was checked against the linked sources in December 2026, not by a solicitor.

The typefaces are Gabarito and Figtree, under the Open Font License in `public/fonts/OFL.txt`.
