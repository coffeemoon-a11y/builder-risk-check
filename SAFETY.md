# Online safety and the feedback board

Checked on official sources on 30 December 2026. This is a reading of the rules, not legal advice.

## Do the UK online safety rules apply?

**Possibly, so plan as if they do.** A service is exempt if its users can only post comments or reviews on what the provider publishes, share them, and react with likes, votes or ratings ([Online Safety Act, Schedule 1, paragraph 4](https://legislation.gov.uk/ukpga/2023/50/schedule/1/paragraph/4)). Comments and votes on ideas the moderator publishes fit that well. Two parts are less clear:

- **Replies to other people's comments.** The exemption doesn't mention them.
- **The work plan.** One person's plan opens on another person's phone. The words travel inside the link and never reach our server, but the Act covers content that one user "may encounter" through a service. We found no official answer for this.

Being small is not an exemption. Checking every comment first lowers the risk but doesn't remove the duties either.

## What a small service has to do if they apply

From [Ofcom's summary](https://www.ofcom.org.uk/online-safety/illegal-and-harmful-content/illegal-content-duties-under-the-online-safety-act):

| Duty | Where it stands |
|---|---|
| Written illegal content risk assessment, within three months of launch, then kept up to date | Draft below. The owner needs to finish and date it |
| Remove illegal content quickly once aware of it | Nothing shows before approval, and "Don't show" is instant |
| An easy way to report, and a way to complain | Report on every comment, and "Ask for another look" on your own hidden one |
| Say in the terms how people are protected | "How this board works" on the board |
| Check whether children are likely to use it | To do before release. It is aimed at adults who own homes |
| Keep written records | This file |

## Draft risk assessment

| Risk | How likely, and why | What reduces it |
|---|---|---|
| Illegal content of any kind on the board | Low. Text only, no pictures, no private messages, no profiles | Every comment and reply is read first |
| Abuse or threats aimed at a person | Low. No names or accounts | Names are flagged, contact details refused, reports come first in the queue |
| Fraud, such as a fake trader advert | Low to medium. Links and phone numbers attract it | Links are flagged, phone numbers refused |
| Untrue claims about a builder | Medium. It is the subject people care about | Business names and accusations are flagged. The rules say not to name anyone |
| Harmful content inside a work plan or its photo | Low. Sent privately between two people who are working together | We never receive it and can't see it. The app shows only plain text and small photos |

## Before release

1. The owner reads this file, changes what is wrong and dates it.
2. Use [Ofcom's guidance](https://www.ofcom.org.uk/online-safety/illegal-and-harmful-content/illegal-content-duties-under-the-online-safety-act) to finish the assessment and the check on children.
3. To stay closest to the exemption, `REPLIES` is `"off"` in `wrangler.jsonc` until the owner chooses. Comments and votes on ideas still work.

## Why legitimate interests

The purpose is to improve the app with the people who use it. Comments and votes are needed for that, and there is no lighter way to hear from users. We ask for no names or accounts, refuse contact details, check everything before it shows, delete what we hide, and let people delete their own. So the effect on them should be small. The owner should read this and agree with it before release.
