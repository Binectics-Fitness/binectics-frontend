# Legal documents: privacy policy, terms, cookie policy

## TL;DR

- The privacy policy, terms of service and cookie policy at `/privacy` (tabs `?tab=terms`, `?tab=cookies`) are **drafts for legal review**, written from the app's real data flows. The text lives in `src/app/privacy/legalDocs.tsx`.
- **No lawyer has reviewed them.** Every page shows "Draft: not yet reviewed" until the owner records counsel's sign-off and publishes them in **Admin > Legal details**.
- Facts only the owner can give (company, RC number, address, DPO, retention periods, hosting region, processors, liability cap, venue...) are NOT in code. They are stored by the API (`legal_profile`, edited in Admin > Legal details) and filled into the text. A value not supplied yet shows a visible "to be confirmed" marker while the policy is a draft.
- The build never fails over a missing value. The page refuses to show "published" while any required value, or any processor confirmation, is missing (the API refuses it too).
- If the API is down the page shows the last good copy this server read, or a clear draft notice with no values.
- `/legal` (an older copy with invented details) redirects to `/privacy`.

## How it fits together

| Piece | Where |
|---|---|
| Policy text, with `<F k="...">` for each owner fact | `src/app/privacy/legalDocs.tsx`, `LegalFacts.tsx` |
| Public page (server-rendered, re-read every 5 minutes) | `src/app/privacy/page.tsx`, `src/lib/legal/publicLegalProfile.ts` |
| "May this say published?" rule | `src/lib/legal/legalFacts.ts` (`resolveFacts`) |
| Admin form | `src/app/admin/legal/`, `src/lib/legal/legalFields.ts` (labels and help text) |
| API | binectics-api `src/legal-profile/` (`GET /legal-profile`, `GET/PUT /admin/legal-profile`, `PUT /admin/legal-profile/review`) |

A change in Admin shows on the public page within about five minutes (the page's revalidation window).

## Where the content comes from

| Topic | Evidence |
|---|---|
| Health Connect (types, retention, sharing switches) | Unchanged from the reviewed v3.2 section, which matched the API `health-data` module |
| Fasting and faith plans | API `src/fasting`; mobile `src/faith/prayerTimes.ts` computes dawn and sunset on the phone from a chosen city |
| Device location | Mobile `src/hooks/useExplorePlace.ts` (foreground permission, Explore only) |
| Account deletion | API `src/account-deletion` purges at once and retries failures daily, within 30 days |
| Data export | Settings, Privacy download of the member's own history (JSON or CSV); wording from main, 28 Nov 2026 |
| Cookies | Web `src/lib/utils/storage.ts`, `src/lib/constants/regions.ts`; API `auth.controller.ts` |
| Payments | Paystack only; no cut of member payments |
| Processors | The API's catalogue: Paystack, Azure, Netlify, Vercel, Cloudinary, Sentry (crash reporting), Firebase, Expo, PostHog (EU, consented analytics). The owner confirms each |

Claims rules followed: no iOS / App Store, no health claims about fasting, prayer and sunset times described as estimates, no invented prices or trial lengths.

## Law referred to (check every citation with counsel)

- Nigeria Data Protection Act 2023 (Act No. 37 of 2023). Gazette copy: https://ncc.gov.ng/media/801/view
- NDPC, General Application and Implementation Directive (GAID) 2025: https://ndpc.gov.ng/wp-content/uploads/2025/07/NDP-ACT-GAID-2025-MARCH-20TH.pdf
- Secondary summaries used to locate provisions: Future of Privacy Forum (https://fpf.org/blog/nigerias-new-data-protection-act-explained/), DLA Piper (https://www.dlapiperdataprotection.com/index.html?c=NG&t=law). Section numbers come from these, so counsel should confirm each one against the gazette.

## Questions for counsel

1. Lawful basis for health data a provider keeps about a member (PAR-Q, session notes): is Binectics a processor there, and does the provider need its own notice?
2. Explicit consent for sensitive data: is starting a log, connecting Health Connect or starting a faith plan a clear enough act, or does each need a separate consent screen?
3. Cross-border transfer basis for Azure and the US-based processors, once the production region is known.
4. Whether Binectics is a data controller "of major importance" under the GAID (registration tier, audit return, DPO duty).
5. Minimum age, and whether under-18 members can join with parental consent.
6. Retention periods for payment records under Nigerian tax law.
7. Enforceability of the liability cap and the dispute venue.
8. Consumer protection: the FCCPA 2018 and any rules on auto-renewal and refunds.
