# Pediatric Sleep Diary

**Try it:**

- **App:** https://craigcanaparimd.github.io/sleep-diary/
- **Demo (preloaded with 7 nights of sample data):** https://craigcanaparimd.github.io/sleep-diary/demo.html
  — uses its own separate storage, so it never shows or touches a real diary
  on the same phone
- **Plan builder mockup (design only, not the working tool):** https://craigcanaparimd.github.io/sleep-diary/docs/specs/plan-builder-mockup.html
- **Sample exports** — what the clinic receives: [text summary](examples/sample-summary.txt) · [CSV](examples/sample-export.csv) · [PDF report](examples/sample-report.pdf)
- **Source-available** under the [PolyForm Noncommercial license](LICENSE) —
  free for families, nonprofits, academic/government institutions, research,
  and small clinical practices (≤5 clinicians); larger for-profit
  organizations and commercial products need a
  [commercial license](LICENSE): [github.com/CraigCanapariMD/sleep-diary](https://github.com/CraigCanapariMD/sleep-diary)

A small installable web app (PWA) for parents to track a child's sleep (3–14+ days)
and share results with their sleep clinic. No server, no accounts: all data stays
on the parent's phone until the parent exports it (plain-text summary for MyChart,
printable PDF report with the sleep chart, CSV for research, JSON/Google Drive for
backup). Works fully offline once opened; supports multiple children per device.

## Files (deploy all of them)

- `index.html` — the clinical app. This is what parents use.
- `sw.js` — service worker: offline support and instant loading. **Bump
  `CACHE_VERSION` at the top whenever you change `index.html`** so installed
  phones pick up the update.
- `manifest.webmanifest` — makes the app installable ("Add to Home Screen").
- `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` — app icons.
- `demo.html` — identical app, but pre-loads 7 nights of sample data on first
  open (for demonstrating to colleagues). Regenerate it after editing
  `index.html` (it is `index.html` plus one seed `<script>` block). Safe to delete.
- `plan.html` — the **clinician-side plan builder** (see below) and
  `qrcodegen.js` (its QR library — Nayuki, MIT). Safe to delete if you don't
  use plans.

- `tests/` — automated checks (`npm test`, Node 22 or later, no installs
  needed). They run the real script from `index.html` against made-up nights.
  Not needed on the website, and harmless there.

## How families use it (no accounts, nothing to install from a store)

Parents scan a QR code or open the clinic's link, then "Add to Home Screen."
That's it — no GitHub, no app store, no sign-up. Everything below this point
is for the **clinician or developer** hosting the app.

## Deploy on GitHub Pages (~2 minutes, one-time, clinician/developer only)

1. Sign in at github.com → **+** (top right) → **New repository**.
   Name it `sleep-diary`, leave it **Public**, click **Create repository**.
2. On the new repo page: **uploading an existing file** link → drag in **all
   the files above** → **Commit changes**.
3. Repo **Settings** → **Pages** (left sidebar) → under "Build and deployment",
   Source = **Deploy from a branch**, Branch = **main** / **(root)** → **Save**.
4. Wait ~1 minute. Your app is live at:
   `https://YOUR-USERNAME.github.io/sleep-diary/`

Updating later: edit/replace files in the repo (remember the `CACHE_VERSION`
bump in `sw.js`). Pages redeploys automatically; installed phones get the new
version on their next online open.

## Clinic handout (suggested wording)

[Staff walkthrough, teach-back and pilot measures](docs/clinic-onboarding.md) · [Review cases and calculation rules](docs/clinic-review.md)

> **Your sleep diary**
>
> First evening ______   Last evening ______   Send on ______   Send to ______
>
> 1. Use the phone of the person keeping the diary. Scan the clinic code. **Add the diary to your Home Screen, then open the new icon before entering anything.** On iPhone the icon and Safari have separate diaries. If you can’t add it, tap **Use this browser instead** and open the diary in that same browser every day.
> 2. Choose the length your team requested, usually 14 nights. Try yesterday’s entry together. It counts in the summary. Tonight is night one. If you cannot remember last night, tap **Start tonight instead**.
> 3. Choose a morning reminder. Save the calendar event and check the alert. Each morning, tap **Add last night** or **Finish last night**. Check the four times, choose a waking answer and save. Estimates are fine. If you forget a night, leave a gap and keep going.
> 4. After the last morning entry, tap **Share with my sleep team**. Copy the short summary, paste it into MyChart and send it. Then tap **Print / save PDF**, save the PDF and attach it to the same message. If you can’t attach it, email the PDF to: ______ (clinic address). Check both before sending.
> 5. Your team can only see what you share. To keep a backup for yourself, open **Share → Advanced**. The backup includes all children on this phone.

## What the app does

- **Diary**: one entry per night — lights out, sleep onset, final wake, out of
  bed, awakenings (time, duration, whether a parent helped), naps, and notes.
  New entries prefill from the previous night. A **Right now** card records
  lights out, night wakings and naps as they happen (kept as a draft until the morning
  entry, which starts from those times). Missed nights are surfaced as
  one-tap catch-up chips. Replacing an already-recorded night asks first.
  A one-row preview of the night redraws as the times change, with gentle
  "worth a look" notes (never blocking) when something looks off for the
  child's age. One optional tap rates the night on the Consensus Sleep
  Diary's 5-point scale. Teenager and Young adult diaries also ask "Got into
  bed" and report sleep efficiency two ways (from lights out, and from
  getting into bed).
- **Chart**: Mindell & Owens–style shaded log, one row per day, noon → noon.
- **Summary**: mean ± SD lights-out / onset / wake / midsleep; sleep latency,
  night TST, TIB, sleep efficiency (TST÷TIB), WASO, awakenings and parental
  interventions per night, nap sleep, 24-h TST, Sleep Regularity Index
  (Phillips et al., 5-min epochs, consecutive days) — plus, if an age group is
  set, a comparison of mean 24-h sleep against the American Academy of Sleep
  Medicine recommended ranges (Paruthi et al., *J Clin Sleep Med* 2016;
  endorsed by the American Academy of Pediatrics): within, below or above
  the recommended range.
- **Share**: copy-paste text summary (MyChart), printable PDF report including
  the chart, CSV export, JSON backup file, optional Google Drive backup.
- **Multiple children** per device, each with their own diary, initials, and
  age group.
- **Clinician sleep plans**: a clinician builds a plan at `plan.html`
  (targets, an optional stepped bedtime schedule, a nightly checklist, a
  note) and hands the family a QR code or link. The plan travels entirely
  inside the link's `#` fragment — no server involved. The family taps
  "Add this plan"; the diary then shows each night's computed target while
  they log, draws dashed target lines on the chart, and adds a plan-adherence
  table to the summary, text export, and PDF report. Families can remove a
  plan at any time; plans never modify entries.

## Privacy / compliance posture

- No data is transmitted to, or stored by, the clinic, Yale, or GitHub.
  GitHub Pages serves the static files only; it never receives diary entries.
- Diary data is stored in the browser's IndexedDB (with a localStorage mirror)
  and the app requests persistent storage so the OS won't silently evict it.
  "Add to Home Screen" gives the app its own storage partition on iOS.
- Parents are asked for initials only, never names or DOB (age *group* only).
- Sharing is patient-initiated (paste into MyChart / PDF / email attachment),
  mirroring existing patient-generated-data workflows.
- The optional Google Drive backup writes one file to the **parent's own**
  Google account using the `drive.file` scope (the app can only access the one
  file it created). Disabled until configured — see below.

## Enabling Google Drive backup (optional)

1. console.cloud.google.com → create a project (e.g., "Sleep Diary").
2. **APIs & Services → OAuth consent screen**: External; fill app name,
   support email, developer contact. Add scope
   `https://www.googleapis.com/auth/drive.file`.
3. **APIs & Services → Library**: enable the **Google Drive API**.
4. **Credentials → Create credentials → OAuth client ID → Web application**.
   Under "Authorized JavaScript origins" add your Pages origin, e.g.
   `https://YOUR-USERNAME.github.io` (origin only — no path).
5. Copy the client ID into `index.html`: find `const GOOGLE_CLIENT_ID = "";`
   and paste it between the quotes. Commit (and bump `CACHE_VERSION` in `sw.js`).
6. Before clinic-wide rollout, submit the consent screen for verification;
   unverified apps are capped at ~100 test users and show a warning screen.

## Data dictionary (CSV export)

`waking_status` distinguishes yes, no, unknown and legacy. Unknown leaves sleep duration, efficiency, WASO, waking counts and intervention counts blank. Legacy means no waking row in an older entry. [Calculation details](docs/clinic-review.md).

One row per night: `child_initials, date, lights_out, sleep_onset, final_wake,
out_of_bed, sol_min, tst_min, tib_min, se_pct, waso_min, n_awakenings,
n_parent_interventions, awakenings_detail, n_naps, nap_sleep_min, naps_detail,
got_into_bed, tib_from_bed_min, se_from_bed_pct, sleep_quality, logged_at,
logged_lag_days, reported_by, nap_status, onset_parent, onset_place,
onset_carried, waking_status, notes`. Times are 24-h clock; durations are
minutes. `se_pct` is sleep efficiency from lights out; the three "from bed"
columns are filled only for the Teenager and Young adult age groups.
`sleep_quality` is 1 (Very poor) to 5 (Very good); `logged_at` is when the
night was first entered (the phone's local time).

**For research**: the [`redcap/`](redcap/) folder has a ready-made REDCap
data dictionary and coordinator guide, and the app's Share tab has a
"Research use" section — the family enters a participant code and downloads
a REDCap-ready CSV (repeat instances keyed to study day; no initials, no
notes). See [the REDCap spec](docs/specs/redcap-research-backend.md) for the
planned direct-submission Phase B.


Durations are worked out from the clock times entered, without the time
zone, so on the two nights a year the clocks change (daylight saving) a
night's durations can be off by an hour. The times themselves are as
entered. The Sleep Regularity Index leaves out the daytime of any day where
the nap question went unanswered, rather than counting it as awake.

## Recommended sleep duration reference values (hours per 24 h, by age)

| Age group | Recommended | Source |
|---|---|---|
| Newborn 0–3 mo | 14–17 | NSF (the AASM makes no recommendation under 4 months) |
| Infant 4–12 mo | 12–16 | AASM |
| Toddler 1–2 y | 11–14 | AASM |
| Preschool 3–5 y | 10–13 | AASM |
| School age 6–12 y | 9–12 | AASM |
| Teen 13–18 y | 8–10 | AASM |
| Young adult 19–25 y | 7 or more | AASM/SRS adult statement |

Sources: Paruthi S, et al. Recommended Amount of Sleep for Pediatric
Populations: A Consensus Statement of the American Academy of Sleep Medicine.
*J Clin Sleep Med* 2016;12(6):785–786 (endorsed by the American Academy of
Pediatrics). Newborns: Hirshkowitz M, et al. *Sleep Health* 2015;1(1):40–43,
re-certified by Dzierzewski JM, et al. *Sleep Health* 2026 (10-year
systematic review).
Adults: Watson NF, et al. *Sleep* 2015;38(6):843–844.

## Brand

Styled with the shared Canapari "Fossil" brand system — see
[`../brand-styleguide.md`](../brand-styleguide.md). Tokens are pasted into the
`<style>` block of `index.html`; light and dark themes both supported.

## Roadmap

**Working plan:** [docs/ROADMAP.md](docs/ROADMAP.md) (November 2026). It
orders the work in phases: (1) data shape and data quality: "got into bed"
for teens, a second efficiency metric, a live preview of each night as it's
entered, gentle plausibility notes, entry timestamps, a morning sleep-quality
rating, and a sleep-timing graph in the report; (2) clinical content in the
plan builder (CBT-I, bedtime game and bedtime pass, optional per-patient
questions in Consensus Sleep Diary wording); (3) the clinic release; (4)
everything below that waits for real use. New questions follow the Consensus
Sleep Diary (Carney et al., *SLEEP* 2012) so the app stays comparable to the
research standard.

**Shipped from the roadmap** (specs kept in [`docs/specs/`](docs/specs/) as
design history):

- ✅ **Clinician sleep plans** ([spec](docs/specs/clinician-plan-push.md)) —
  the `plan.html` builder with protocol prefills, QR/link plan capsules, the
  in-diary accept flow, nightly targets, chart overlays, and adherence
  reporting. See "What the app does" above.
- ✅ **REDCap Phase A** ([spec](docs/specs/redcap-research-backend.md)) — the
  [`redcap/`](redcap/) data dictionary + coordinator guide and the Share
  tab's research export.

Still ahead:

- **[Teen screen-time tracking](docs/specs/teen-screen-time.md)** — part of
  the teen version below: last-screen-off time and screens-in-bed captured in
  ≤3 taps, rendered on the sleep chart next to sleep onset, with
  screen-to-sleep buffer and school/weekend stats in the summary.
- **[Education packs](docs/specs/protocol-templates.md)** — night-keyed
  "what to expect" content paired with plan protocols (the capsule format
  already carries the protocol id), plus the chronotherapy "marching sleep
  window" chart visual.
- **[REDCap Phase B](docs/specs/redcap-research-backend.md)** — opt-in
  enrollment via QR and one-tap "Send to study" through a tiny stateless
  relay that keeps the API token off the client. Waits for a real protocol.
- **Teen self-report version** — a variant written *for adolescents, not
  parents*: first-person language, self-entry each morning, and fields that
  matter clinically for teens — evening device/screen use (what, until when,
  in bed or not), caffeine, school night vs. weekend patterns. The existing
  metrics (midsleep, SRI, weekday/weekend drift) are especially relevant to
  adolescent delayed sleep phase. Planned as a collaboration with two teenage
  co-developers (the author's sons), who will contribute as named,
  credited contributors on this public repo — real, shipped, public work;
  the working plan (tooling, fork-and-PR structure, review-as-teaching) is
  in [docs/teen-collaboration.md](docs/teen-collaboration.md).
  Open question: teen *mode* inside this app (shared codebase, shared fixes)
  vs. a separate teen-owned fork; leaning mode-plus-credit, decide when work
  starts.
- **Parent view (under 13) and teen view (13 and up)** — direction set
  2026-09-16, refined 2026-11-09: age sets the default view, and a one-time
  parent/teen choice at setup (whoever's phone it is) can change it. The
  "got into bed" time and the sleep efficiency counted from it come earlier,
  in roadmap Phase 1, for the Teenager age band. Sleep medication and
  nightmare fields become clinician-switched optional questions (Phase 2).
- **Later protocol modules** — CBT for nightmares; CBT for narcolepsy.
- **Research fork — Sleep Well Be Well (R61/R33)** — separate from the clinic
  build and outside the security review. Intervention ages 6 months–5 years.
  Needs: weekly feedback to parents; a personalized goal (move bedtime 15
  minutes earlier each week for 3 weeks when mean bedtime is later than 9 pm);
  validation of the diary against actigraphy;
  REDCap export layer (and whether REDCap can hold a rolling log of all
  entries). Open before any code: ownership and licensing of work done
  under the award.
- **App Store / Google Play releases** via the Capacitor shell already in
  this repo (see [NATIVE.md](NATIVE.md)) — enables reliable daily reminder
  notifications.
- **Clinic pilot** — QR handout, feedback from real families, then iterate.
- **Other languages, Spanish first**, an **accessibility audit**, and an
  idea for a **parent "Today" dashboard**: see
  [docs/ROADMAP.md](docs/ROADMAP.md), Phase 4.
- **Enable Google Drive backup** (on hold until IT weighs in) — register a free Google Cloud OAuth client
  ID (consent screen + `https://craigcanaparimd.github.io` as authorized
  origin) and paste it into `GOOGLE_CLIENT_ID` in `index.html`. The code has
  shipped for a while; only the registration is missing. Backups go to the
  **family's own Drive** via a `drive.file`-scoped token (the app can touch
  only the one file it creates) — no data ever passes through the developer.
  ~15 minutes, and the single biggest remaining data-loss protection.
- **[Consultant sync & caseload dashboard](docs/specs/consultant-sync.md)** —
  opt-in, invite-driven sharing with a sleep consultant's dashboard
  (commercial track; the family app stays local-first and account-free).

## License / attribution

Source-available under the [PolyForm Noncommercial License 1.0.0 with an
additional small-practice grant](LICENSE). In plain English:

- **Always free**: families and personal use; nonprofit and academic
  hospitals and clinics; educational, government, public-health, and
  research institutions (including rehosting and modifying the app —
  keep the license file and copyright notice).
- **Also free**: direct patient care by any practice with **five or fewer
  licensed clinicians**, regardless of profit status. (Care must be
  delivered by licensed clinicians — this tier doesn't cover coaching or
  consulting services.)
- **Commercial license required** (contact canapari@gmail.com): patient care
  in larger for-profit healthcare organizations, and incorporating this
  software into any paid product or service (apps, platforms, EHR
  integrations, coaching programs, white-labels) at any size.

Versions published on 2026-07-11 between 16:06 and 21:15 US Eastern (commits
d0dc4d5–62f96f4) were MIT-licensed and remain so; earlier versions were
published without a license.
Chart format inspired by the Mindell & Owens pediatric sleep log. Not a
medical device; provides no diagnosis or treatment advice. Sleep-duration reference
values are cited in the app and above.
