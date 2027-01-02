# Online safety and the feedback board

Checked on official sources on 2 January 2027. This is a reading of the rules, not legal advice. **It is a draft until the owner has signed and dated it.**

## Do the UK online safety rules apply?

**Plan as if they do.** On 2 January 2027 the owner chose to let people reply to each other on the board. A service is exempt if its users can only post comments or reviews on what the provider publishes, share them, and react with likes, votes or ratings ([Online Safety Act, Schedule 1, paragraph 4](https://legislation.gov.uk/ukpga/2023/50/schedule/1/paragraph/4)). That doesn't mention replies to other people's comments, so this file no longer relies on it.

**The work plan is less clear.** One person's plan opens on another person's phone. The words travel inside the link and never reach our server, but the Act covers content that one user "may encounter" through a service. We found no official answer, so the plan is covered below too.

Being small is not an exemption. Checking everything first lowers the risk but doesn't remove the duties.

## What only the owner can do

- [ ] Read this whole file and change what is wrong.
- [ ] Agree or change each **proposed level** in the risk assessment. Compare them with the General Risk Level Table in Part 3 of [Ofcom's guidance](https://www.ofcom.org.uk/siteassets/resources/documents/online-safety/information-for-industry/illegal-harms/updates/risk-assessment-guidance-and-risk-profiles.pdf?v=419947). We couldn't open that part, so the levels here are our judgement and have not been checked against it.
- [ ] Decide the check on children. We propose an answer and say how weak the evidence is.
- [ ] Be the named person responsible for illegal content, reports and complaints. Keep the name in a private copy, because this repository is public.
- [ ] Choose how often to open `/admin` and how soon to answer a report, an appeal and a complaint. Suggested: look every day, act on a report the day it is seen, answer the rest within 7 days. Nothing in the app promises this yet.
- [ ] Put a contact on `public/privacy.html`. Complaints about how the board is run go there, so this must be done before release.
- [ ] Check the new rules on under-16s, below.
- [ ] Sign and date both assessments, and put the next review in a calendar.

| | Illegal content | Children's access |
|---|---|---|
| Completed by | | |
| Agreed by | | |
| Date completed | | |
| Next review, within 12 months | | |

## What has to be done, and where it stands

From [Ofcom's summary](https://www.ofcom.org.uk/online-safety/illegal-and-harmful-content/illegal-content-duties-under-the-online-safety-act), its [code for services like this](https://www.ofcom.org.uk/siteassets/resources/documents/online-safety/information-for-industry/illegal-harms/illegal-content-codes-of-practice-for-user-to-user-services-24-feb.pdf?v=391889) and its [record-keeping guidance](https://www.ofcom.org.uk/siteassets/resources/documents/online-safety/information-for-industry/illegal-harms/record-keeping-and-review-guidance.pdf?v=427857). The codes are numbered measures. These are the ones for every service, plus D9, which is for services that are neither large nor at risk of several harms.

| Measure | What it asks | Where it stands |
|---|---|---|
| A2 | One named person is accountable | **Owner to do** |
| C1, C2 | Review content that may be illegal, and take it down quickly | Built. Nothing shows before approval, replies included. "Don't show" works at once |
| D1, D2 | Complaints are easy to find and make, with room to explain, by keyboard and screen reader too | Built. Report is on every comment and reply, with no account. Not tried with a real screen reader |
| D7 | Treat a report of illegal content as a reason to review it, promptly | Reports come first in the moderator's queue. **Owner to keep up** |
| D9, D10 | Decide appeals promptly, and put back what was wrongly hidden | Built. "Ask for another look" works on comments and replies, and Approve puts them back. **Owner to keep up** |
| D11 | Explain complaints about automatic detection | The app only flags words for a person to read, and the board says so. It does refuse contact details by itself, which is about privacy |
| D12 | Someone handles other complaints, within a set time | **Owner to do:** the contact and the time |
| D13 | A written policy before ignoring baseless complaints | Not used. Every report is read |
| G1, G3 | Terms that say how people are protected, easy to find and read | "How this board works", on the board |
| H1 | Remove accounts run by banned terrorist groups | There are no accounts. Such content would not be approved |

**One gap in our reading.** The code was changed on 9 September 2026, and we couldn't open the new full version. The [list of changes](https://www.ofcom.org.uk/siteassets/resources/documents/online-safety/information-for-industry/illegal-harms/detecting-intimate-image-abuse/amendments-to-illegal-content-codes-of-practice-for-user-to-user-services.pdf?v=425051) adds picture matching for some higher-risk services, and the board takes no pictures. Ofcom also [announced more measures](https://www.ofcom.org.uk/siteassets/resources/documents/consultations/category-1-10-weeks/consultation-online-safety---additional-safety-measures/statement-main-docs/summary-of-chapters.pdf?v=427943) in November 2026, some for every service, such as a policy on banning users for child abuse content. We found no start date. Check again at release.

**Records.** Keep this file dated, in plain English, and up to date. Git keeps the earlier versions, which must be kept for at least three years.

## Illegal content risk assessment: draft

Due within three months of launch, and best done before. Review it every 12 months, and before any big change, such as adding pictures, accounts, private messages or automatic approval.

### 1. The service

A free web app for homeowners and builders in the UK. People can write on one board: comments of up to 1,000 characters, and replies one level deep. Groups and proposed solutions are written by the moderator. There are no users yet, so there is no history of reports to learn from. That is the main weakness of this draft.

Ofcom's risk factors, and whether the board has them:

| Factor | Here? |
|---|---|
| Discussion between users, and commenting | Yes |
| Posting without an account or a name | Yes. It makes repeat abuse harder to stop, which is why everything is read first |
| Children can open it | Yes. There is no age check |
| Links in what people write | They can type one, but it shows as plain text and is flagged to the moderator |
| Recommending content | Ideas are sorted by stage and votes, the same for everyone. Nothing is chosen for a person |
| Profiles, connections, groups of users, private or encrypted messages | No |
| Pictures, video, livestreams, location | Not on the board |
| Selling goods or services, searching what users wrote | No |
| Adverts or income from attention | No |

### 2. The risks

Likelihood is judged with the checks in place. Every line relies on the same one: **a person reads each comment and reply before anyone else can.** If that stopped, every level would need to be judged again.

| Kind of illegal content, from Ofcom's 18 | Proposed level | Why |
|---|---|---|
| Terrorism | Negligible | Wrong place and audience for it. Text only |
| Child sexual abuse: grooming | Negligible | No private contact, profiles or contact details. Nobody can reach another person directly |
| Child sexual abuse: images | Negligible | The board can't take pictures |
| Child sexual abuse: links | Low | A link could be typed. It is flagged, can't be tapped, and would not be approved |
| Hate | Low | Possible in any open text, for example about a tradesperson's background |
| Harassment, stalking, threats and abuse | Low | The likeliest harm here, because replies let people argue and some are angry with a builder. Names are flagged, and replies can be switched off |
| Controlling or coercive behaviour | Negligible | No way to follow, track or contact a person |
| Intimate image abuse | Negligible | No pictures |
| Extreme pornography | Negligible | No pictures. A link is flagged |
| Sexual exploitation of adults | Negligible | No listings or contact details |
| Human trafficking | Negligible | No job adverts or contact details |
| Unlawful immigration | Negligible | The same |
| Fraud and financial offences | Low | A fake trader or "get your money back" offer is likely to be tried. Phone numbers and email addresses are refused, and links flagged |
| Proceeds of crime | Negligible | No selling or contact details |
| Drugs | Negligible | The same |
| Firearms, knives and other weapons | Negligible | The same |
| Encouraging suicide or serious self-harm | Low | Losing money to a building job can cause real distress, and a cruel reply is possible |
| Foreign interference | Negligible | Tiny reach, and not about politics |
| Animal cruelty | Negligible | No pictures or video |
| Cyberflashing | Negligible | No pictures or private messages |
| Other illegal content | Low | Nothing suggests a particular offence. Look again after the first months of reports |

Untrue claims about a builder are mostly a matter for defamation law, not this assessment. They are likely here, so business names and accusations are flagged and the rules say not to name anyone.

**Using the board to help commit an offence.** Mainly fraud and harassment, as above. Nothing said on the board reaches a person privately.

**The work plan.** A plan goes between two people who already have each other's number, through a messaging app that we don't run. It can hold text and up to four small photos on each side. We never receive it, so we can't check it or take it down. The likeliest harm is abuse or an unwanted picture sent by someone the person already knows, who could send the same in the messaging app itself. Proposed level: low for harassment, intimate images and cyberflashing, negligible for the rest. People can block and report in the messaging app.

### 3. What is done about it

Checking first, flags, refusing contact details, Report, "Ask for another look", limits on how fast one address can post, one level of replies, replies that come down with the comment they answer, text only, and two off switches: `REPLIES` and `COMMENTS`.

**When something may be illegal:** tap "Don't show" first and think afterwards. If someone is in danger, call 999. Report child sexual abuse content to the [Internet Watch Foundation](https://report.iwf.org.uk/) or the police, and don't copy or share it. Hidden comments are deleted after 30 days, so if the police may need one, ask them before then.

**When someone sounds in distress:** the board has no way to write to them privately. Don't show the comment, and use the message to its writer to point them to help, such as Samaritans on 116 123.

### 4. Checking that it works

Each month, note how many comments, replies, reports and appeals there were, what kinds, how long they waited and how many decisions changed. Numbers only, with no names or quotes, in a private file. Marking a report as dealt with deletes it, so note it first. If reports of one kind repeat, or something illegal gets shown, do the assessment again.

## Are children likely to use it? Draft

Every service covered by the Act has to record this check within three months of launch, and then every year ([Ofcom's guidance](https://www.ofcom.org.uk/siteassets/resources/documents/consultations/category-1-10-weeks/statement-age-assurance-and-childrens-access/childrens-access-assessments-guidance.pdf?v=396655)). If it isn't done, the service is treated as likely to be used by children.

**Step 1. Can children open it?** Yes. Only strong age checks would allow a "no", and there are none. Asking people to tick that they are 18 doesn't count.

**Step 2. Is a significant number of children using it, or likely to be drawn to it?** Proposed answer: **no.**

| Ofcom's question | What we have |
|---|---|
| Does it offer something children want? | No. It is for agreeing and paying for building work on a home |
| Does the content appeal to them? | No games, entertainment, characters or celebrities |
| Does the design? | It has a colourful house drawing and simple pictures. They explain building work, but this is the point that goes the other way |
| Are children part of the plan or the marketing? | No |
| Is there evidence about who uses it? | **None yet.** It has no users, and we don't track visits or ask for ages |

The guidance says "no" needs evidence, and to be cautious when unsure. Before signing, the owner could ask a few people who try the app who in their home would use it, and look for anything children say on the board. If the answer becomes "yes", a children's risk assessment and more protections are needed.

## New rules for under-16s, from 26 May 2027

The government plans to raise the age for social media accounts to 16 ([announcement](https://www.gov.uk/government/news/childhood-first-government-raises-social-media-age-to-16-from-may-2027)). Parliament had still to approve the rules when we checked. A service may be covered if people see each other's content and it has features such as displayed likes next to a prominent way to interact. The board shows vote counts and has replies, so this is worth checking. Reasons it may not apply: the service must also be likely to be used by children, there are no accounts, and some kinds of service are left out by their main purpose. Ofcom's guidance for working this out was [a draft until at least 27 January 2027](https://www.ofcom.org.uk/online-safety/protecting-children/consultation-guidance-for-social-media-services-on-new-duties-to-raise-the-user-age-to-16). Look again once it is final. Switching off replies, or hiding vote counts, would move the board further away from these rules.

## Why legitimate interests

The purpose is to improve the app with the people who use it. Comments and votes are needed for that, and there is no lighter way to hear from users. We ask for no names or accounts, refuse contact details, check everything before it shows, delete what we hide, and let people delete their own. So the effect on them should be small. The owner should read this and agree with it before release.
