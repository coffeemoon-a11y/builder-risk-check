# Release

Cloudflare's guidance was checked on 30 December 2026. The steps have not been run on a real account yet. Only release with the owner's yes.

## What it costs

Nothing on the Free plan. Stay on that plan: going over a limit then stops part of the app instead of creating a bill.

| Free limit, per day | What uses it | At the limit |
|---|---|---|
| Pages, scripts and pictures: unlimited | Opening the app | Not limited |
| 100,000 server requests | Two each time the app opens, plus comments and lookups | Comments and lookup stop. The check still works |
| 5 million database rows read | Up to 50 each time comments are shown | Comments stop. The check still works |
| 100,000 database rows written | Sending and checking comments | New comments fail |

Limits reset at midnight UTC and are shared by everything in the account. Sources: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [static files](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations), [database pricing](https://developers.cloudflare.com/d1/platform/pricing/), [database limit since September 2026](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/).

Two things the guidance does not say: whether sign-up asks for a payment card, and which plans include the rate limits this app uses against spam. Check both at the first release.

## First release

1. **Make a free account** at cloudflare.com and confirm the email address.
2. **Choose the web address.** In Workers & Pages, select Change next to "Your subdomain". The app's address will be `home-work-plan.<subdomain>.workers.dev`, so **pick a subdomain without a personal name in it**.
3. **Sign in** on a computer with Node 22.19 or later, in this folder:

       npm install
       npx wrangler login

4. **Create the database in the EU.** This can't be changed afterwards.

       npx wrangler d1 create builder-risk-check --jurisdiction eu

   Put the `database_id` it prints into `wrangler.jsonc` in place of the zeros. The id is not a secret.
5. **Read `SAFETY.md`** and work through "What only the owner can do". Sign and date the two assessments.
6. **Test, then release.** Comments stay off until step 7.

       npm test
       npm run deploy

7. **Set the key for checking comments.** Use a password manager to make one of at least 20 characters. Never put it in this folder: the repository is public.

       npx wrangler secret put ADMIN_KEY

8. **Add a second lock to the moderator's page.** In Cloudflare's Zero Trust, go to Access, then Applications, and add two self-hosted applications: the app's address followed by `/admin`, and by `/api/admin/*`. Allow only the owner's email address. Opening the page then needs a code sent to that email, as well as the key. Check that the free plan covers this; the page we read doesn't say. [Source](https://developers.cloudflare.com/workers/configuration/cloudflare-access/).
9. **Finish `public/privacy.html`.** Add who runs the app and a way to contact them. Check whether the data protection fee applies, using the ICO's self-assessment.
10. **Company lookup, optional.** With a free Companies House key: `npx wrangler secret put COMPANIES_HOUSE_KEY`.

## Check after every release

- Open the address on a real iPhone and a real Android phone. Start a plan at `/`, and finish the survey at `/check`.
- Add it to the home screen, switch on flight mode and open it again.
- Make a plan, send it on WhatsApp to a second phone, answer it there and send it back. Try one plan with four pictures of the homeowner's own, which makes the longest link, and one answer with a photo. The answers must arrive, and changes must be marked as new.
- At `/check`, add a payment reminder on an iPhone and on an Android phone, from the browser and from the home screen. It must open in the calendar at the right time.
- Send a comment at `/feedback`. It must not appear to anyone else. Approve it at `/admin`, group it, propose a solution and mark it delivered. The phone that sent it must show each step. Reply to it from a second phone, approve the reply, report it, hide it, and ask for another look. Then delete both.
- In the Cloudflare dashboard, open the app's Observability page. No requests should be listed.
- Open `/admin` in a private window. It must ask for the email code first. Then open `/api/admin/comments` the same way.
- If lookup is on, look up one company and compare it with the public register.

## Later releases

Run `npm test`, then `npm run deploy`. If a file in `public/` changed, raise the number in `public/sw.js` first.

## If something goes wrong

| Problem | What to do |
|---|---|
| The new version is broken | `npx wrangler rollback`, then choose the last good version. It does not change the database |
| Comments are being abused | Set `COMMENTS` to `"off"` in `wrangler.jsonc`, then `npx wrangler deploy` |
| Replies are causing trouble, but comments are fine | Set `REPLIES` to `"off"` the same way. It hides replies and keeps them in the database |
| Comments were lost | `npx wrangler d1 time-travel restore builder-risk-check --timestamp="2027-01-01T12:00:00+00:00"` with the right time. It goes back at most 7 days and replaces everything newer, including deletions people asked for |
| The admin key may be known to others | Run step 7 again with a new key |
| Errors with no clear cause | `npx wrangler tail` shows requests live, without storing them. They can include visitors' addresses, so don't save the output |
| The whole app must go offline | Set `workers_dev` to `false` in `wrangler.jsonc`, then `npx wrangler deploy`. Phones that opened it before keep an offline copy |

## Settings that matter

- **Request logs are off.** Cloudflare turns them on for new apps and keeps them for up to 7 days, and they can hold visitors' addresses. That would break the privacy page. [Source](https://developers.cloudflare.com/workers/observability/logs/workers-logs/).
- **Spam limits use the visitor's address**, because there are no accounts. People on one mobile network can share an address, so the limits are per minute and short. They are approximate, and separate in each Cloudflare location. [Source](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).
- **The free `workers.dev` address** is meant for hobby projects. Move to a domain name if people come to depend on the app; that costs money, so it needs the owner's yes. [Source](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/).
