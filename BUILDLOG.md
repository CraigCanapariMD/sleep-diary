# Build log — how this app came to be

A running record of how a practicing physician (no formal software training)
built, shipped, and maintains a clinical tool with an AI coding agent
(Claude Code). Kept as source material for talks/slides on "vibe-coding" real
clinical solutions. **Convention: every working session appends an entry below.**

---

## The problem (the part only a clinician could specify)

Paper sleep diaries are the workhorse of pediatric sleep medicine and they
fail constantly: families forget them, fill them in from memory the night
before clinic, lose the paper, and nobody computes sleep latency, efficiency,
WASO, or regularity from a hand-drawn grid. Commercial apps harvest data,
require accounts, and don't produce clinic-ready output.

**The spec, in one sentence:** a diary that takes a parent ~1 minute each
morning, keeps every byte of data on the parent's own phone (no server, no
accounts, nothing for a hospital privacy office to review), and exports
physician-grade summaries the family can paste into MyChart.

## Design principles (decided up front, enforced throughout)

1. **Data lives on the parent's phone.** No backend, no analytics, no PHI in
   transit. Sharing is always patient-initiated.
2. **Initials and age *group* only** — never names or DOB.
3. **Evidence-based numbers**: metrics clinicians actually use (TST, SOL, SE,
   WASO, midsleep ± SD, Sleep Regularity Index), age comparison against NSF
   recommendations (Hirshkowitz 2015, re-certified Dzierzewski 2026), chart
   modeled on the Mindell & Owens log.
4. **Zero-friction distribution**: a QR code in clinic. No app store required
   (though a store version is scaffolded — see NATIVE.md).
5. **Free to run**: single HTML file on GitHub Pages. Hosting cost: $0.

## Division of labor (the honest version, for the talk)

- **Physician**: the problem, the clinical requirements, the metrics that
  matter, the privacy posture, the NSF reference values and citations, every
  design judgment call (MIT license, age bands, what the report must contain)
  — and QA, on a real iPhone, in real time.
- **AI agent**: all code, testing in a browser it drives itself, docs,
  git/deploy mechanics, and the "what are our options" analyses (PWA vs
  native, what a store submission entails) that informed the judgment calls.
- **Stack chosen for maintainability by a non-engineer**: one HTML file, no
  framework, no build step for the web version. Anyone (or any future AI
  session) can read it top to bottom.

---

## Timeline

### 2026-06-10 — v1 in an afternoon
Single-file web app: diary entry, Mindell-style chart, summary statistics
(including the Sleep Regularity Index), text/CSV export, optional Google
Drive backup. Deployed on GitHub Pages. Commits `e490de1`, `925df1e`.

### 2026-07-11 — v2 sprint: from web page to installable, shippable product
One session. The v2 feature work landed in a ~30-minute commit window
(16:03–16:31) because the physician reviewed a written improvement plan
first, then said "do all of it."

- **16:03 `e3061f4` v2**: real PWA (manifest, service worker, offline, app
  icons), durable storage (IndexedDB + persistence request — protects weeks
  of family data from iOS eviction), multi-child profiles, prefill-from-last-
  night entry, overwrite guard, missed-night catch-up chips, backup nudges,
  print/PDF physician report with the chart, NSF age-band comparison, shared
  "Fossil" brand system with dark mode, accessibility fixes.
- **16:04 `d0dc4d5`**: open-sourced under MIT — any clinic can rehost.
- **16:11–16:14 `933a6b9`, `d9d1dc0`**: Capacitor iOS/Android shell —
  native projects, icons/splash, local-notification daily reminders, OS
  share sheet, and NATIVE.md documenting the store-submission path.
- **16:21–16:31 — the QA loop, physician on iPhone, agent fixing live:**
  - `4491e8e`: chart was silently truncated on desktop (hidden macOS
    scrollbars) — spotted from a screenshot.
  - `e6071bf`: iOS time inputs overflowed their columns; a literal "null"
    rendered on fresh installs; header collided with the iOS clock. All
    three from one phone screenshot.
  - `cb57425`: install banner — one-tap install on Android, Share→Add-to-
    Home-Screen instructions on iOS (Apple allows no install API).
  - `9a38baf`: updates now apply on the same open (auto-reload when the new
    service worker takes control) after the two-open update dance confused
    the first real user (the physician).

**Talking point from this day:** the fastest QA loop in medicine — clinician
finds a bug on their phone, texts a screenshot, the fix is live in under
five minutes, total infrastructure cost still $0.

---

## Suggested slide skeleton (draft, refine when building the deck)

1. Title: "Vibe-coding clinical tools: a sleep diary in two afternoons"
2. The clinical problem — a photo of a crumpled paper sleep diary
3. Why commercial apps don't fit (privacy, accounts, no clinical output)
4. The one-sentence spec; the five design principles
5. What "vibe-coding" actually looked like (prompt → plan → "do all of it")
6. Live demo / screenshots: entry flow, chart, summary, MyChart paste
7. The physician report (print/PDF with the shaded chart)
8. Privacy architecture: no server — literally nothing to breach
9. The QA loop: my iPhone screenshot → fixed and live in minutes
10. Division of labor: what I did vs. what the AI did
11. Costs: $0 hosting, $0 software; App Store path = $99/yr if wanted
12. What's next: store apps (scaffolded), reminders, adoption in clinic
13. Lessons for colleagues: start with the problem you own; keep data local;
    one file beats a framework; test on your own phone; open-source it

---

## Session entries (append going forward)

*Template: date · what changed & why · commit range · anything
presentation-worthy (bugs found by real use, judgment calls, costs, time).*

### 2026-07-11 (retroactive founding entry)
Everything above. Also: Xcode installed (components downloading) toward
running the iOS shell in the simulator; live site confirmed at
https://craigcanaparimd.github.io/sleep-diary/.

### 2026-07-11 (later) — install prompts, instant updates, sample exports
User-QA-driven polish: smart install banner (one-tap install on Android;
Share→Add-to-Home-Screen instructions on iOS, which allows no install API);
auto-reload when an updated service worker takes control (updates now appear
on the same open — added after the two-open update dance confused real-device
testing); iPhone entry-form fixes from a phone screenshot (input overflow,
stray "null", header vs. status bar). Added "Try it" links to the README and
an examples/ folder with real exports from the 7-night demo dataset — text
summary, CSV, and the one-page PDF report — generated via a new `?print` URL
mode (also handy for automated report snapshots). Commits `cb57425`…this one.
Talking point: the sample PDF in examples/ is the single best "here's what
your clinic receives" slide asset.

Roadmap decision made today: a **teen self-report version** (first-person
language, self-entry, evening device/screen use and caffeine fields, school
vs. weekend nights) to be built *with the author's teenage sons as credited
co-developers* — giving them shipped, public, open-source work for their CVs.
For the talk, this becomes the closing slide: the tool didn't just solve a
clinic problem, it became a family software apprenticeship.

### 2026-07-11 (evening) — demo sandboxing + "your data lives here" copy
Physician QA again: the demo link showed his real diary. Root cause — demo
and app share a browser origin, so they shared storage; a new family opening
the demo first would have started their real diary polluted with sample data.
Demo now uses its own storage key (fully sandboxed, verified). Also added
plain-language copy in-app and in the clinic handout: the diary lives only on
this phone in this browser — it won't appear on other devices; use backups.
Talking point: "local-only data" is a privacy win parents must be TOLD about,
or it reads as a bug.


### Picking up dinner after working on this all afternoon
Came up with some more ideas-- 1-3 below; the money one was #3-- pushing clinician plans. After seeing Claude's plan, changed the license



### 2026-07-11 (night) — roadmap session: three directions specced
No code changed (no CACHE_VERSION bump needed). Wrote full specs for the
three roadmap directions into `docs/specs/` and linked them from the README:

1. **REDCap research backend** — resolved the core tension (local-first app
   vs. research data capture) with opt-in research mode; Phase A is just a
   shipped REDCap data dictionary + an "Export for research" CSV variant
   (record_id / repeat-instance columns, initials & notes stripped), Phase B
   a stateless serverless relay so the REDCap API token never ships in the
   world-readable app.
2. **Teen screen-time tracking** — ≤3-tap morning capture (screen-off time,
   in bed y/n), rendered as a glyph on the chart rows so screen-off sits
   visually next to sleep onset; "juxtaposition, not judgment" is the design
   principle. Scoped into four separable PRs for the teen co-developers.
3. **Clinician-pushed plans** — the sleeper favorite: a static plan.html
   builder emits a QR/link with the plan JSON in the URL *fragment* (never
   hits any server, PHI-safe by construction); the diary shows tonight's
   computed targets while logging, stair-steps bedtime-fading targets on the
   chart, and adds an adherence table to the PDF report.

Judgment call for the talk: all three were designed to preserve the app's
"no server, no accounts" posture — plans travel by QR, research needs a
deliberate opt-in, and the only new infrastructure anywhere (the REDCap
relay) is owned by the study team, not the app. Session run as a spec-writing
sprint on the last day of the Fable model preview.

### 2026-07-11 (night, cont.) — plan builder mockup
Answered "what would the clinician interface look like?" with a working
high-fidelity mockup: `docs/specs/plan-builder-mockup.html` (Fossil-branded,
self-contained, clearly flagged as a mockup). Five form cards (who/when,
targets, bedtime fading, checklist chips, family note) beside a sticky live
preview: a phone frame showing the exact plan strip the family will see in
the diary's morning entry, a stair-step SVG of the fading schedule, and the
generated link + byte count (~500 bytes) with an illustrative QR. Verified in
the browser: fade math computes "reaches 9:30 PM target on night 13," chips
live-update the phone preview and payload size. Real QR encoder (MIT
qrcodegen) to be vendored when this graduates from mockup to plan.html.
Talking point: the clinician tool is itself serverless — the "backend" for
pushing a treatment plan is a URL fragment.

### 2026-07-11 (late night) — protocol templates & education packs
Craig's idea, immediately specced and mocked: the plan builder shouldn't
start blank. New `docs/specs/protocol-templates.md` — named protocols
(bedtime fading, graduated extinction, camping out; phase advance and
chronotherapy for teen DSPS) prefill the whole builder, paired with
night-keyed "what to expect" education shown in the family's diary. Key
architecture: **parameters travel in the QR capsule; education content ships
with the app** (versioned packs, e.g. `gradext@1`), so capsules stay ~500-700
bytes and clinical text stays curated and citable in-repo. Mockup upgraded to
match: protocol picker with five working prefills, a supervision warning
banner on chronotherapy, and a `delay` mode in the fade engine — real modular
around-the-clock math ("3:00 AM, 3 h later every night, reaches 9:30 PM on
night 8"). Caught a genuine clinical bug in preview: the wake time stayed
anchored at 7 AM mid-chronotherapy; fixed so the whole sleep window shifts
together (night 1: 3:00 AM–12:30 PM). Dev war story for the talk: the diary's
own service worker (registered when the preview opened the app root) kept
serving a stale mockup during testing — the offline feature biting its own
developer.

### 2026-07-11 (license change) — MIT → PolyForm Noncommercial + small-practice grant
Craig's call after a real business-model discussion: the diary (and
especially the upcoming plan-builder/protocol tech) stays free for families,
nonprofits, academia, government, research, AND any practice with ≤5
licensed clinicians regardless of profit status — but larger for-profit
groups using it in patient care, and anyone building it into a paid product,
need a commercial license (canapari@gmail.com). Implementation: LICENSE is
now PolyForm Noncommercial 1.0.0 (verbatim, fetched from the canonical repo)
with an "additional grant" section on top — clinician headcount chosen over
revenue thresholds because even a solo pediatric practice clears typical
small-business revenue caps. Pre-2026-07-11 versions remain MIT (that grant
can't be revoked). README/package.json updated; "open source" wording
changed to "source-available" throughout. Timing was deliberate: relicensing
is trivial while there's exactly one copyright holder — after the boys'
credited contributions land, any change needs every contributor's sign-off.
Talking point: licenses enforce themselves through big organizations'
compliance departments — the small honest users you'd never chase are
exactly the ones you exempted anyway.

### 2026-07-11 (late night, cont.) — clinician plans SHIPPED (spec → mockup → feature in one evening)
The plan-push spec became real code. `plan.html` (clinician-side) is the
morning's mockup promoted to production: real QR codes (vendored Nayuki
qrcodegen, MIT, compiled from the official TypeScript), a printable family
handout with scan-me instructions, and an app link derived from the page's
own directory so rehosted copies work unchanged. Diary-side (`index.html`):
`#plan=` capsules are decoded on load and the fragment immediately scrubbed
from the URL bar; an accept card lets the family add or decline; the entry
form gains a plan strip showing THAT night's computed target (fade schedules
and chronotherapy's around-the-clock delay mode both implemented) plus
checklist tap-offs stored per entry; the chart draws dashed terracotta
target ticks (appended after the bars so they stay visible); Summary, the
MyChart text export, and the PDF report all gained a plan-adherence table.
Verified end-to-end in the browser: built a bedtime-fading plan dated 3 days
back, accepted it, logged two nights, and confirmed the numbers by hand —
+10 and +25 min lights-out deviations reported as +18 mean, tick x-positions
exact to the pixel. CACHE_VERSION 2.1.6 → 2.2.0, demo/www rebuilt.
Talking point: the entire "backend" for pushing a treatment plan into a
patient-held app is base64 in a URL fragment — zero infrastructure, zero
PHI exposure, and it shipped the same day it was designed.

### 2026-07-11 (last call) — REDCap Phase A shipped
The research on-ramp, exactly as specced this morning: a `redcap/` folder
with a ready-made data dictionary (enrollment + repeating `sleep_night`
instrument, 18-column format validated; teen screen fields included now so
instruments won't fork later) and a coordinator guide, plus a "Research use"
card in the Share tab — participant code in, REDCap-ready CSV out
(record_id = code, repeat instance = days since first night so re-imports
update instead of duplicate; initials and free-text notes deliberately
stripped). Verified in-browser: seeded two nights, captured the actual
download blob, checked every computed metric by hand (SOL 20 min, SE 94.1%
— correct). CACHE_VERSION 2.2.0 → 2.2.1. Talking point: the app went from
"suitable for REDCap import" (a README aspiration) to a working research
instrument in one commit, because the CSV schema was designed for it from
day one.

### 2026-07-12 — Consultant SaaS groundwork (spec only, no code)
Strategy session: ruled OUT hosted-PHI/HIPAA territory for the foreseeable
future (business-associate liability isn't worth it; clinicians already have
the MyChart export and the REDCap path). Ruled IN a commercial track aimed at
sleep consultants — not covered entities, real caseload-tracking pain, and
the PolyForm NC license already reserves monetized products. Wrote
`docs/specs/consultant-sync.md`: invite-code/QR connect flow (same pattern
as plan capsules), pseudonymous sync as idempotent upserts on
(shareCode, date) — which falls out of the existing backup-v2/merge design —
family app stays local-first with no accounts, dashboard + backend to live
in a separate private repo. Phasing starts with demand validation using
demo.html before any code. Also queued: a Yale Ventures conversation before
the product takes money. Zero changes to index.html; CACHE_VERSION untouched.
Talking point: the app's "no server" constraint turned out to be the design
asset — sync bolts on as an outbox, not a rewrite.

### 2026-07-12 (later) — Adversarial review + data-loss hardening + sync Phase 1
Went hunting for bugs in index.html and found a real data-loss one: restoring
a backup on a new phone silently dropped the clinician plan and study code
(applyBackup only merged entries+settings) — fixed; `sync` consent
deliberately does NOT restore, it belongs to the device where it was given.
Storage hardening: state now carries meta.savedAt and load keeps the NEWER
of IndexedDB vs localStorage (before, a stale IndexedDB copy silently beat a
fresher localStorage one); the debounced save flushes on pagehide/
visibility-hidden so swiping the app away within 250 ms of "Save night" can
no longer lose the entry; backup nudge starts at 3 nights (was 5); the iOS
install banner now warns that Safari-logged nights do NOT carry into the
home-screen app (separate storage container) and walks through
backup-file → restore. Correctness: WASO is clipped to the [onset, wake]
window so TST agrees with the chart; naps that cross noon warn instead of
vanishing silently; saving a night with inconsistent times (the classic
AM/PM slip) now asks for confirmation — one bad night drags every mean in
the report. Consultant sync Phase 1 (docs/specs/consultant-sync.md) is in,
behind an empty SYNC_ENDPOINT so production behavior is unchanged:
#connect= invite → consent card → per-child outbox → idempotent pushes,
delete tombstones, revocation, Stop sharing. Everything verified in the
browser: unit checks by hand (WASO 45 where 30+15-clipped+0-outside, TST
565 = 610−45), and the full sync lifecycle against a mocked backend —
invite GET, consent, save → POST payload, delete → tombstone, stop →
DELETE. CACHE_VERSION 2.2.1 → 2.3.0, demo/www rebuilt. Talking point: the
scariest bug wasn't in the sleep math — it was the backup that quietly
forgot the doctor's plan.

### 2026-09-08 — Naps become start time + duration
Craig's call: the nap entry asked for four clock times (into bed, fell
asleep, woke, out of bed) while a night awakening asked for one time and a
number of minutes. Two different mental models for the same "how long was
my kid asleep" question, and the four-field one is the harder ask at 6 AM.
Naps now match awakenings — "Fell asleep at" plus "Slept for (minutes)" —
with a small "Woke at 2:25 PM" line under the pair so a mistyped duration is
visible before it reaches the chart. The stored `woke` time is derived from
the pair, so the chart, the summary table, the REDCap export and the
consultant-sync payload all keep reading the one field they already read;
nothing downstream changed. Nights recorded under the old form still open
correctly: `napDur()` falls back to the elapsed time between asleep and
woke, and the export keeps printing their in-bed/out-of-bed pair
(`napDetail()` drops it only when it is absent). The dropped in-bed/out-of-bed
nap times were never surfaced anywhere — `napInBed` was computed and then
used by nothing — so the only loss is the nap in-bed arrows on the chart for
new entries. CACHE_VERSION 2.3.0 → 2.4.0, demo sample data and www rebuilt,
REDCap dictionary note updated for the new naps_detail shape.
Talking point: the feature wasn't "add a field," it was "notice that two
screens asked the same question two different ways" — the kind of thing you
only see when the person specifying it also uses it.

### 2026-11-09 — Roadmap session: Garay notes + three diary papers
No code this session; a planning pass that produced docs/ROADMAP.md. The
Yale ITS intake date still isn't set, so the time went to deciding what the
app should store before any family uses it. Inputs: the 9/8 meeting with
Dr. Garay (15 items, checked one by one against the code: only "no crying
tracker" and "camping out isn't the default" were already true) and three
papers: the Consensus Sleep Diary (Carney 2012), its validation against EEG
and actigraphy (Dietch & Taylor 2021), and McHill/Czeisler/Klerman 2026 on
online diaries. The papers changed the plan more than expected. The CSD
already has, in validated 3rd-grade wording, most of what Danielle asked for
(got into bed, caffeine, alcohol, sleep meds, "woke earlier than planned"),
so new questions copy its wording. Dietch: diaries are accurate for sleep
*timing* but overestimate sleep efficiency by ~7% with wide error, so the
report leads with timing and judges SE on weekly means. McHill: people clean
their own data when they *see* it, which turns "consistency checks" into a
live one-row preview of the night instead of pop-ups. Decisions: parent/teen
is asked once at setup (it's whoever's phone it is); "got into bed" and the
second efficiency number ("SE from getting into bed", next to "SE from
lights out") are teen-band only; a once-a-day *morning* reminder .ics, plus
a chronotherapy calendar generated in the family's diary because phones
don't print; "How did your child sleep last night?" on the CSD's 5-point
scale, shown as faces the way CBT-i Coach does it. Phase 1 goes in before
the security-review freeze.
Talking point: the 2012 consensus diary had already answered half of the
clinician's wish list. The work was reading it, not inventing the questions.

### 2026-11-09 (later) — Opening the repo to a first outside contributor
Craig's 16-year-old son is joining as a contributor (the plan in
docs/teen-collaboration.md, now real). Set up for fork-and-PR: CONTRIBUTING.md
written for a beginner (synthetic data only, never real patient data; fork →
branch → signed-off commit → PR; run it with `python3 -m http.server`),
CONTRIBUTORS.md, a PR template with a checklist, and
examples/synthetic-backup.json, three weeks of a made-up toddler in the app's
own backup format, verified by restoring it in the app (21 nights, no time
warnings). `main` is now protected: PRs required, no force pushes, no
deletion, admins can still push. Four "good first issue" tasks opened, two of
them teen-version groundwork: teen wording for the entry form and a
synthetic teen diary with a late body clock. Open question parked for a
lawyer: the DCO covers the noncommercial license, not the commercial one.
Talking point: the first contributor's onboarding doc leads with "made-up
data only" — in a medical app, that's the rule that matters most.

### 2026-11-09 (evening) — Roadmap Phase 1: data shape and data quality
All eight Phase 1 items and the D1 setting, in one pass, before any family
has a diary to migrate. New per-night fields, all optional: `intoBed`
(Teenager and Young adult age bands only; it starts equal to lights out and
follows it until the two are set apart), `quality` (1–5, the Consensus Sleep
Diary's anchors, five tappable faces with the chosen label underneath),
`loggedAt` (set silently on the first save, never changed by an edit) and
`editedAt`. New per-diary setting: `settings.reporter` (parent or teen),
asked once in Setup, defaulting from the age band; it picks the wording of
the quality question and nothing else yet. `computeNight()` is untouched:
the second efficiency number lives in a separate `bedMetrics()`, so a diary
with none of the new fields produces the same numbers and the same table
columns as before. The entry form now draws the night as one chart row that
redraws on every keystroke, with "Worth a look" notes underneath (24-hour
sleep more than 2 h outside the recommended range for the age, a nap
overlapping the night, a nap over 4 h, an awakening outside the sleep
window, over 3 h to fall asleep). None of them block; the save-time confirm
is still the only dialog. The plan checklist is reworded for the morning at
render time, by exact match on the label text from plan.html's library, so
a clinician's custom item is never rewritten beyond "tonight" → "last
night", and reports keep the original wording. The report and Summary tab
gained a sleep-timing graph (lights out and sleep onset in one panel, wake
in another, plan targets dashed) and sleep efficiency by week with a
one-line caveat from Dietch & Taylor. Both CSVs and the REDCap dictionary
carry seven new columns. Verified in the browser: the synthetic toddler
backup restores to the same 21 nights, SE 90%, same table columns; a new
night stamps `loggedAt` and an edit leaves it alone; the demo's new made-up
teenager shows SE 88% from lights out against 79% from getting into bed
(checked one night by hand: 420 ÷ 520 min = 80.8%); an AM/PM slip empties
the preview bar. CACHE_VERSION 2.4.0 → 2.5.0, demo and www rebuilt.
Same day, Craig's call: the age comparison moved from the NSF ranges to the
AASM consensus statement the AAP endorsed (Paruthi 2016). Teenager now
starts at 13, which settles the roadmap's "what about 13-year-olds" note;
newborns keep the NSF range because the AASM gives none under 4 months, and
young adults use the adult statement's "7 or more hours". The comparison is
now within / below / above; the "may be appropriate" band is gone.
Craig also settled the checklist wording: "Woke up at the planned wake time";
the chair item reads "Chair stayed in the same spot or moved farther away",
because families set their own pace; and morning bright light came out of
the phase-advance plan altogether (impossible on school days for most teens,
and possibly mistimed in a true phase delay).
Talking point: the form didn't get a single new pop-up. The check is a
picture of the night, drawn while you type.

### 2026-11-09 (night) — The nap question
Craig's point: an empty nap list meant two different things, "skipped the
nap" and "forgot to log it", and the usual fix (a reminder) is exactly the
nagging the app avoids. Resolution: children who usually nap see one-tap
answers in the nap section, their usual nap ("+ Usual nap (1:05 PM, 70
min)") or "No nap that day". Nothing is filled in until tapped. "Usually
naps" is learned from the diary (a nap on 3 of the last 7 logged days; the
usual nap is the median start and length); until there is a week of data
the age group decides. Craig's correction to the first draft: teenagers do
nap, so they are asked by default and school-age children are not. An
unanswered day is stored as "not recorded" rather than zero (`napAsked`
without `noNap`), left out of the nap and 24-hour averages, and counted in
the report ("Naps answered on 8 of 9 days"). Entries from before the
question existed still count as zero and are not re-asked on edit. New
export column `nap_status`. Verified in the browser on the demo toddler
(usual-nap chip adds the nap and draws it in the preview; "No nap" saves
as a real zero; an untouched section saves as not recorded and drops out
of the nap mean) and on fresh school-age, toddler and unset-age diaries.
Still CACHE_VERSION 2.5.0 (same unreleased PR). Not changed: a morning nap
is still drawn at the right-hand end of the previous day's chart row.
Talking point: the fix for missing data wasn't a reminder. It was letting
"nothing happened" be an answer.

### 2026-11-09 (late) — Morning naps land on the right row
A bug older than today, found while describing how naps work: each chart
row runs noon to noon, but naps are stored with the calendar day they
happened on, so a 9:30 AM nap was drawn at the right-hand end of its own
day's row, which is the *next* morning. One day late on the chart and in
the regularity index, and mostly for infants, who are the ones with
morning naps. The stored data was right, so the fix is in the drawing:
`napPieces()` puts a before-noon nap at the end of the previous day's row,
splits a nap that runs through noon across the two rows, and gives a
morning nap its own naps-only row when the day before has no entry. The
regularity index uses the same placement. One change inside
`computeNight()`, flagged because Phase 1 otherwise left it alone: a nap's
length is now its clock length, so a nap from 11:30 AM for 90 minutes
counts whole instead of raising "split it at noon" (the save-time warning
remains for a nap that ends before it starts). The entry form's preview is
one night, so it says in a line that before-noon naps are on the Chart tab,
and two new soft notes catch a nap typed as 1:00 AM and a morning nap that
starts before that morning's out-of-bed time. Verified in the browser: the
synthetic toddler (afternoon naps only) is unchanged (21 rows, 19 naps, SE
89.7%, SRI 86.7); a made-up infant shows morning naps after the right
night, the noon-crossing nap in two pieces counted as 90 minutes, and a
naps-only first row.
Talking point: the bug was found by explaining the feature out loud, not by
testing it.

### 2026-11-13 — Sleep-onset context and BISQ-aligned night-waking help
From Craig's 11/13 conversation with Dr. Garay: the diary asked when a child
fell asleep but not how, and the sleep-onset association is most of what a
behavioral plan changes. Two optional questions now sit right under "Fell
asleep", for every age group below Teenager: where a parent was (in bed
with child, in the room, out of the room) and where the child fell asleep
(own bed or crib in own room, own bed or crib in parents' room, parents'
bed, somewhere else). The wording follows the BISQ (Sadeh 2004; BISQ-R,
Mindell 2019), since the Consensus Sleep Diary has no equivalent. To keep
the one-minute morning, the answers carry forward from the previous night
and collapse to one line ("Fell asleep: in own bed · parent in the room
✎ change"); a hidden `onsetCarried` flag records whether the saved answer
was carried untouched or picked that morning, so the report can say
"Parent present at sleep onset: 9 of 14 nights (confirmed 9)". On a plan
that is about parental presence (camping out, bedtime fading) the parent's
place is not carried: it is asked fresh every night, while the child's
location still carries. Night-waking help now matches the BISQ too:
"Comforted in room" is split into "Picked up, held or rocked" and "Soothed
without picking up (pat, shush, brief check)", with the old code kept for
display only, and "Fed" is offered under age 3 only. Numbered 1.10 in the
roadmap because 1.9 was already the nap question. Verified in the browser
with synthetic data: a toddler (first night open with nothing selected;
next night carried and collapsed, saved as carried; re-tapping the carried
answer saves it as confirmed), a camping-out plan night (presence empty,
location preselected), a preschooler (no "Fed" offered; saved "Fed" and
"Comforted in room" still display), and a teen diary (questions absent).
The 21-night synthetic backup still gives SE 89.7% and 13 helped wakings.
CACHE_VERSION 2.5.0 → 2.6.0, demo and www rebuilt, three new export
columns, REDCap dictionary updated.
Talking point: the cheapest question is one the app answers for you and
lets you correct. The trick is remembering which answers were yours.

### 2026-12-07 — "Right now": bedtime and naps as they happen
Craig's question while preparing the YNHH IT overview: the diary assumes
everything is entered the next morning, so what if a parent wants to log
bedtime and naps as they happen? It couldn't: a night was one record, and
Save was blocked until all four main times were filled in. Now a "Right
now" card sits at the top of the Diary tab with one big button for the
time of day: Nap started / Nap ended from 5 AM to 7 PM, Lights out now
from 5 PM to 4 AM, and in the morning "Finish last night" with a line
saying what was recorded. Each tap goes into a per-child draft
(`child.live`, keyed by the evening the night began; a lights out after
midnight belongs to the night before), never into `entries`, so the chart,
report, exports and missing-night chips only ever see finished nights.
Each recorded time has −5 / −10 / Undo for the parent who taps late. The
morning form starts from the recorded times instead of the previous
night's ("Filled in from what you recorded at the time…"); a carried
"fell asleep" earlier than tonight's lights out moves to lights out, and
teen diaries start "got into bed" there too. A silent `live` flag on the
saved night lets the logging line say "Lights out recorded at the time on
N of M nights", and it is dropped if the parent then changes that time in
the form. Not offered: "fell asleep now" (onset is an estimate you make in
the morning) and night wakings (that means a phone in hand at 3 AM).
Drafts aren't in backups and expire after 14 days. Second change, found
while placing the card: the Setup card (initials, age group, who fills it
in) was always fully open, so on a phone the daily button sat below a
form filled in once. It now folds to one line ("TEST · Toddler · parent
fills in ✎ change") after the first saved night or "Done", with a one-tap
"Switch to AB" for families with more than one child; a brand-new diary
still opens with Setup first. Verified in the browser with the synthetic
toddler and a faked clock: nap 1:15–2:40 PM → 85 min; lights out 7:52 PM,
−5 → 7:47; next morning's form prefilled (19:47, nap 13:15 for 85 min),
saved with the flag, draft cleared, report line counted it; a 12:20 AM
lights out filed under the night before; editing it in the form dropped
the flag; teen band, two children, and first-run order checked.
CACHE_VERSION 2.6.0 → 2.7.0, demo and www rebuilt.
Talking point: the question came from writing a slide that said "about a
minute each morning", and noticing the app assumed it was *only* the morning.

### 2026-12-07 (later) — Setup safeguards: age group asks first, adding a child is visible
Craig, trying the new folded Setup: "✎ change" opens the full card, and a
parent could change the child's age group by accident. That matters more
than it looks. The age group decides the teen-only fields, the sleep-onset
questions, the nap question, the "Fed" waking option, and the report's
sleep-need comparison, which is recalculated for nights already recorded.
Locking it was considered and rejected (children age into the next band,
and a wrong pick at setup needs fixing), so moving a diary that has
recorded nights from one age group to another now asks first, naming both
groups and saying the recorded nights themselves are not changed. Picking
an age group for the first time doesn't ask. Second, adding a child was
hidden as the last option in the child dropdown, which a one-child family
never opens; it is now a visible "+ Add another child" button, and the
dropdown only appears once there are two children to choose between.
Verified in the browser with synthetic data: cancel keeps Toddler (and the
dropdown snaps back), OK switches to Preschooler, the add button opens Setup
for the new child, and the new child's first age pick doesn't ask.
CACHE_VERSION 2.7.0 → 2.7.1, demo and www rebuilt.
Talking point: a setting you fill in once and a setting you can break by
tapping the wrong line are the same field. Folding it made the second one
easier.

### 2026-12-07 (evening) — Usability audit, first fixes
Craig asked for a usability pass: where might parents get confused? I
walked the app at phone width with synthetic data (first run, a morning
entry, Chart, Summary, Share) and listed 15 findings. Four could lose or
corrupt data, and those went first, with two quick ones:
1. Restoring a backup on a new phone left the family looking at the empty
   "Unnamed child" the phone starts with, the restored diary hidden in the
   child dropdown. An unused placeholder child is now removed and the
   restored diary opens.
2. Restore silently replaced nights already on the phone. Now, if the
   backup's version of a night differs, it asks once ("OK: use the
   backup's version. Cancel: keep what's on this phone."). Identical nights
   are skipped and no longer counted as "updated".
3. A half-entered night vanished when the parent glanced at another tab,
   and Cancel discarded edits without asking. The open form is now kept
   and reattached when the parent comes back, and Cancel asks only if
   something changed.
4. The very first night opened with made-up times (8:00 PM, 6:30 AM) that
   looked like answers and could be saved untouched. With no previous night
   the times now start blank: "Your best guess is fine."
5. The Share tab showed families a developer note ("set GOOGLE_CLIENT_ID in
   the app file"). Gone, and the backup text only mentions Google Drive
   when Drive backup is actually set up.
6. The pasted text summary ran columns together ("6:05 AM6:25 AM", "9 h 30
   min88%") and printed a one-hour nap as "1 h )". Columns are wider, an
   overflowing value always keeps two spaces after it, and whole hours
   print as "1 h".
Verified in the browser on a cleared phone: blank first night; untouched
Cancel doesn't ask; restore lands on the restored child (21 nights, no
leftover placeholder); a second identical restore asks nothing; with two
nights changed on the phone, Cancel kept both and OK replaced both;
lights out typed on a missed night survived a trip to the Chart tab with
its date intact; Cancel after an edit asked. examples/sample-summary.txt is
left as is: regenerating it would change the numbers the IT deck quotes.
Still open from the audit, for Craig and Dr. Garay: diary periods (the
summary always spans every night ever recorded, and a gap shows dozens of
"missing" nights) and a plainer parent-facing summary.
CACHE_VERSION 2.7.1 → 2.7.2, demo and www rebuilt.
Talking point: the worst usability bugs weren't confusing screens. They
were the ones that quietly lost data.

### 2026-12-07 — Accessibility audit and fixes (v2.7.3)
Checked the newest code with in-page scripts (no outside checker could be
loaded) and fixed all nine findings:
1. Every form label is now tied to its field (a small pass after each
   render links a label to the field that follows it), so screen readers
   say "Woke at, time" instead of "time".
2. Recorded-night rows are real buttons with a full spoken name, so
   keyboard and screen-reader users can open a past night.
3. Pop-up messages ("Night saved") are announced (role="status").
4. Every button is at least 44px tall; the chips were 33px.
5. Smallest text raised: card headings 14px, labels, hints and chips 14.5px,
   tables 14px.
6. A 3px teal focus ring on buttons for keyboard users.
7. The tab bar is one Tab stop; arrow keys, Home and End move between tabs.
8. The summary tables have captions for screen readers.
9. The erase button's red is a shade deeper (4.48:1 → 6.1:1).
Passed already: contrast elsewhere in light and dark, chart text
alternatives, no sideways scrolling at 320px, zoom allowed, reading level
about grade 2 on the entry form and grade 6 on Share.
Not done: testing with real VoiceOver and TalkBack.
CACHE_VERSION 2.7.2 → 2.7.3, demo and www rebuilt.
Talking point: most of the fixes were invisible. Sighted mouse users see
almost no change; screen-reader users go from stuck to able to log a night.


### 2026-12-09 — Calendar reminder and catching up on missed nights (v2.8.0)
Craig found two problems while using the app: it's easy to forget, and
catching up after several missed days is stressful. Built from a planning
note he worked out separately:
- **Calendar reminder (D2).** Setup now offers a daily reminder in the
  parent's own calendar. An iPhone web app can't schedule its own
  notification, and Web Push needs a server, so the reminder is a repeating
  calendar event. Apple: eight static .ics files in `reminders/` (6:00 to
  9:30, every half hour), made by `npm run build`, because a calendar file
  generated in JavaScript may fail silently in an iPhone Home Screen app.
  Google: an add-event link with a daily repeat. The event says only "Sleep
  diary (about a minute)".
- **Welcome back.** After a gap that includes last night, a catch-up card
  sits at the top, newest night first ("Start with last night"). Nights
  with "Right now" times say "times recorded" (the form already picks
  them up). It offers the reminder if none was added.
- **Don't remember.** Each missed night can be marked "Don't remember";
  older nights can be marked all at once. Marked nights stop being asked
  about, appear in Recorded nights (three or more in a row fold into one
  line), and can still be filled in. The report adds "21 of 64 nights
  recorded; 37 marked don't remember, 6 not filled in". Marks travel in
  backups; a recorded night always wins.
- No "same as the night before" copy: it would invent regularity and
  flatter the regularity index.
iPhone simulator (iOS 26.5): the Apple button first opened a blank new
tab, because the link had target=_blank. Opened in the same tab, iOS shows
its own "Add to Calendar" sheet over the diary (daily repeat, alert at the
event time), in Safari and in the Home Screen app, and a second tap finds
the same event instead of adding another. Fixed before merge.
Not done: a real iPhone, and the Google button on a real Android phone. Marks are not sent to a
consultant through live sharing (only nights are).
CACHE_VERSION 2.7.3 → 2.8.0, demo and www rebuilt.
Talking point: a gap you admit is better data than a night you guess.

### 2026-12-09 — Catch-up capped at 4 nights; fixing "Right now" times (v2.8.1)
From Craig's own use:
- **At most 4 missing nights.** The catch-up card lists the 4 most recent
  missing nights. Anything older is set aside automatically, so a long gap
  never becomes a long list. Set-aside nights show as "Not recorded" in
  Recorded nights (and can still be filled in). In the report they count
  as "not filled in", not "don't remember": the parent never said that.
  The "mark all older nights" button is gone.
- **Fixing a nap.** Craig tapped "Nap started" at 11:05, came back later,
  tapped "Nap ended", and got a 5-hour nap. The only fix was Undo, which
  deleted the whole nap. A first version added a pop-up and four small
  buttons; Craig found that too complicated. Now:
  - "Nap ended" just records the time. A nap over 3 hours gets a note:
    "That's a long nap. If it ended earlier, tap Fix."
  - Each recorded line (nap or lights out) has one **Fix** button. It opens
    the times to retype, with Save, Cancel and Remove (asks first).
    Clearing a nap's wake time makes it a running nap again.
- **Simpler Diary screen.** At most one nudge at a time (none while
  "Welcome back" shows; then install; then backup). "+ Add last night"
  now sits above a clinician plan card.
- **Calendar reminder starts tomorrow** (shipped separately as v2.8.2: #19 merged before this commit). Craig saw the Apple event start
  on Dec 1 (the fixed date in the static files). The calendar file is now
  made on the phone, starting tomorrow. iPhone simulator (iOS 26.5): Safari
  and the Home Screen app both showed iOS's Add to Calendar sheet with
  "Thursday, Dec 10", daily repeat, alert at the event time. The static
  `reminders/` files and their build step are removed. iOS's sheet does not
  offer a choice of calendar (it uses the main one); the hint now says how
  to move the event afterward. Not checked: a phone with several calendars.
- **One word for gaps.** On screen, every gap says "Not recorded"; the
  report still tells "don't remember" apart from "not filled in".
- **Plain language (aimed at 8th grade).** Rewrote parent-facing text in
  Setup, install, calendar, plan, form checks, Share, backup, research and
  consultant cards into shorter sentences and everyday words. The
  clinician-facing report text and citations are unchanged.
CACHE_VERSION 2.8.0 → 2.8.1, demo and www rebuilt.

### 2026-12-09 (later) — Pilot hardening for the IT review (v2.9.0)

The September IT-review prep promised a hardening pass that never shipped.
A Cowork review caught it. This entry is that pass.
- **Content-Security-Policy.** A `<meta>` policy in index.html: the page may
  run only its own inline script (allowed by SHA-256 hash), may load nothing
  from other sites, and blocks plugins and form posts. The build
  stamps the hash, so `npm run build` after any script edit is now required,
  not just tidy. Google's sign-in and Drive hosts are added only when
  GOOGLE_CLIENT_ID is set. The native www/ copy allows inline script,
  because Capacitor's Android bridge injects its own.
- **SECURITY.md.** How to report a problem, what data the app holds (only
  on the device; nothing leaves unless the family exports it), and which
  versions get fixes.
- **Disclaimer.** "Not a Yale app, not for emergencies; call your child's
  doctor or 911" in Setup, at the foot of the Share tab and on the printed
  report.
- **Consultant sync removed.** The Phase 1 skeleton was inert (empty
  SYNC_ENDPOINT, a const no link can change; `#connect=` only showed a
  toast), but it was still code a reviewer has to read: a network client
  for a server that does not exist. Removed. An old copy or backup holding
  a `sync` field still loads and restores; the field is dropped. The spec
  stays in docs/specs/consultant-sync.md and the code in git history.
- **Version.** package.json said 2.0.0 since July; now 2.9.0 to match
  CACHE_VERSION. A pilot tag is proposed, not pushed.
Tested in the local preview: app, demo, Share tab, print report and
the calendar buttons work with no CSP violations; a synthetic backup with a
`sync` field restores. Not tested: the Google Drive variant of the policy
(no client ID) and the native shell.
CACHE_VERSION 2.8.2 → 2.9.0 (rebased after #21), demo and www rebuilt.
Talking point: the riskiest code in a review is the code that does nothing.

### 2026-12-09 (evening) — Consistency pass (v2.9.1)
Craig found the morning form asked for a nap's length in minutes while
"Right now" asked for start and end times, and that a nap row felt
unfinished. A pass over the parent screens found nine fixes:
1. **Naps are start and end times everywhere.** The form asks "Fell asleep
   at" and "Woke up at" (it used to ask "Slept for (minutes)"). "+ Usual
   nap" and the open-nap hint use times too. Stored data is unchanged
   (asleep, woke, dur).
2. **A check line on each finished row:** "✓ Nap 1:00 PM to 2:30 PM (1 h
   30 min)", "✓ Woke at 2:10 AM, awake 20 min".
3. **No more silent drops.** Save night used to throw away a half-filled
   nap or waking and still say "Night saved". It now stops, scrolls to
   the row, focuses the empty box and says what's missing. Empty rows are
   still just removed.
4. **Teens aren't asked "Did you go in / help?"** about their own wakings.
5. **"Waking", not "awakening"**, on screen ("Night wakings", "+ Add a
   waking"). Reports and exports keep "awakenings".
6. **"✎ Change", not "Fix"**, on "Right now" lines, matching Setup and the
   fell-asleep line.
7. **One way to write a length** ("1 h 30 min").
8. **Plain copy message:** "The summary is selected. Tap Copy."
9. **Teens see "Out of bed"**, not "Out of bed / out of crib".
Tested in the local preview with the synthetic diary: half-filled nap and
waking each blocked Save with the right message; the finished night saved
the nap as 14:13–15:43 (90 min); no help question for a teen reporter; no
CSP violations.
CACHE_VERSION 2.9.0 → 2.9.1, demo and www rebuilt.

### 2026-12-09 (night) — Saves and "Right now" (v2.9.2)

The first fixes from the independent v2.9.1 review (Codex), with tests
written first (`npm test`, added in the test-harness PR).

1. **Older nights can be edited again** (my v2.9.1 regression). A night
   saved with a waking that has minutes but no clock time used to block
   Save, even for a note change. Such a waking is now kept as it was, with
   the check line "✓ Awake 45 min (time not recorded)". A new waking still
   needs its time.
2. **"Recorded at the time" survives an edit.** Any edit used to remove
   the mark from the night, so the report undercounted bedtimes recorded
   live. Now only changing lights out removes it.
3. **Saves land when the app is closed.** The quick copy (localStorage)
   is written first; it used to wait for IndexedDB. If neither store will
   save, the parent is told once to make a backup.
4. **An old cached copy can't overwrite newer data.** If the diary was
   saved by a newer version, this copy shows "This copy of the app is out
   of date…" and saves nothing until reopened.
5. **Two tabs:** when another tab or window saves, this one picks up its
   copy rather than saving over it later.
6. **"Right now" records the time of the tap**, not the time the card was
   drawn. The card redraws when the app comes back to the front and its
   clock updates every 30 seconds (not while a Change box or a field is in
   use). Lights out tapped after midnight still goes on the night before.

Tests: 22 pass, 10 todo (the remaining review items, steps C–F).
CACHE_VERSION 2.9.1 → 2.9.2, package.json 2.9.2, demo and www rebuilt.

### 2026-12-09 (late) — Night calculations (v2.9.3)

Step C of the v2.9.1 review. Tests first; each review item's todo test is
now a normal test. On the synthetic diary every night's numbers, the SRI
and the whole text report are unchanged.

1. **Late sleepers** (P0-6). The four main times are read forward, each
   from the one before, so lights out 3 AM / out of bed 1 PM is 10 hours
   in bed (it was −840 minutes). A waking after noon counts. On the chart
   a row still ends at the next noon, so sleep after noon is cut off at the
   edge there (the numbers count all of it).
2. **AM/PM slips are caught** in the new reading: more than 12 h from
   lights out to falling asleep reads as "before lights out"; more than
   18 h of sleep period, or getting up more than 12 h after waking, is
   flagged.
3. **Overlaps count once** (P0-7): overlapping wakings, and overlapping
   naps. The form notes "Two wakings overlap…" / "Two naps overlap…".
4. **Impossible nights stay out of the averages** (P0-8). A night whose
   times don't fit together stays saved, listed and on the chart, but is
   left out of every average, trend, weekly figure and the SRI. Summary
   and both reports say: "1 night left out of the averages because its
   times don't fit together: Thu, Oct 8. Edit that night to fix it."
   A negative waking length counts as zero; wakings never exceed the sleep
   period.
5. **One nap rule** (P1-7): a nap is 1 minute to under 12 hours, in the
   form, Right now and the report alike.
6. **Nap length from its times** (P1-11): where a stored length disagrees
   with the start and end, the times win everywhere.
7. **Wakings outside the sleep window aren't counted** as wakings or
   parent help (P1-8), matching the minutes, which already left them out.
8. A diary where every night is left out shows "—", not "NaN".

Tests: 34 pass, 4 todo (restore, steps D–E). CACHE_VERSION 2.9.2 → 2.9.3,
package.json 2.9.3, demo and www rebuilt.

### 2026-12-09 (later) — Safer restore (v2.9.4)

Step D of the v2.9.1 review (P0-4, the restore half of P0-5, P1-10).
Tests first; all of the review's todo tests now pass (45 tests, 0 todo).

1. **The backup is checked before anything changes.** A night with an
   impossible date (2026-13-45) or time (25:99), or a broken waking or nap
   list, is left out and counted; the rest of the backup still comes back.
   Bad dates used to go straight in, where the catch-up loop could hang on
   them. A file that isn't a backup, or has nothing readable, changes
   nothing.
2. **Restore works on a copy** and swaps it in only when all of it worked.
3. **Two children, one id.** Every phone calls its first child "c1". A
   backup child with the same id but different initials now comes in as a
   separate child instead of being merged into the one here; the
   "replace these nights?" question no longer compares the two.
4. **Unfinished "Right now" times come back** with the backup.
5. **A recorded night always clears its "don't remember" mark**, including
   one restored over a mark made here.
6. When something needs reading (a separate child added, nights left
   out), the result is a message box, not a passing toast:
   "XY was added as a separate child. Tap “Switch to XY” on the Diary tab
   to see their nights." / "1 night in the backup could not be read and
   was left out."

The synthetic example backup restores whole (21 nights, 0 left out).
CACHE_VERSION 2.9.3 → 2.9.4, package.json 2.9.4, demo and www rebuilt.

### 2026-12-09 (latest) — Date change in a new night; CSV formulas (v2.9.5)

Steps E and F of the v2.9.1 review (P0-3, P1-S1).

1. **Changing the date of a new night leaves the "Right now" times with
   their own night.** The form used to keep them under the new date, save
   them there and delete the draft, so they ended up on the wrong night.
   Now they come off the form (times go back to the last night's, the
   recorded naps are removed, the "recorded at the time" mark goes), the
   draft stays saved for its night, and the hint says: "The times you
   recorded with Right now (lights out 8:05 PM, 1 nap) stay with the night
   of Tue, Dec 8. Change the date back to use them." Changing the date back
   puts them back. A time the parent typed over stays as typed.
2. **CSV cells can't run as spreadsheet formulas.** Text starting with
   = + - @, a tab or a return (a note like "=HYPERLINK(...)") gets a leading
   ' in both CSV exports. Plain numbers, negative ones included, are left
   alone, so REDCap imports are unchanged; the research CSV has no notes or
   initials, so in practice only the participant code could be affected.

Tests: 52 pass (3 form tests for the date change, 4 CSV tests). Checked
against main: the date-change test's scenario put Dec 8's lights out on
Dec 7 and lost the draft there. CACHE_VERSION 2.9.4 → 2.9.5, package.json
2.9.5, demo and www rebuilt.

### 2026-12-09 (last) — Pilot polish: the remaining review items (v2.9.6)

The items left from the v2.9.1 review, as agreed with Craig.

1. **Regularity score and unanswered nap days** (P1-9). The daytime of a
   day whose nap question went unanswered is left out of the SRI
   comparison instead of being read as awake. Nights are still compared.
   Example: three identical days, naps on days 1 and 3, day 2 unanswered:
   87.5 before, 100 now. A day answered "no nap" still counts as awake.
   No change for diaries with every nap day answered (synthetic: 86.70).
2. **Mean times either side of noon** (P1-6): already right since v2.9.3
   (wake times count forward from lights out); a test proves 11:50 AM and
   12:10 PM average to 12:00 PM. No app change.
3. **A half-typed Change box survives a tab switch** (P1-2), like the
   night form. Save, Cancel or Remove clears it.
4. **What Save night says is missing stays under the row**, in the warning
   colour, until the row is complete (UX3); it used to be only a toast.
5. **"Remove this nap?" / "Remove this waking?"** is asked only when the
   row has something in it (UX5).
6. **The nap heading names the day**: "Naps on Tue, Dec 8, before bedtime"
   with "A nap the next morning goes with the next night." It follows a
   date change (UX4). Storage unchanged.
7. **Clickjacking guard** (P2-S3). Shown inside another site's frame, the
   app shows only "The sleep diary only works in its own window." and an
   "Open the sleep diary" button, and loads no data. Nothing in the
   workspace frames it.
8. **Daylight saving** is documented (README data dictionary, report
   definitions): durations can be off by an hour on the two nights a year
   the clocks change.

Not changed, by decision: incomplete nights (UX2, to raise with Dr.
Garay), finding an old night (UX6), one main button per screen (UX7) and
the Summary layout (UX8) until after the pilot; "Lights out / put in bed"
stays (UX9). Pilot tag waits for the freeze date.

Tests: 60 pass. CACHE_VERSION 2.9.5 → 2.9.6, package.json 2.9.6, demo and
www rebuilt.

## Other tboughts

Two compelling articles in NYT on 7/12/26
Helen Ouyang-- on risks of AI scribes
Cunff- on risk of AI search
specifically the fact that when you're searching in AI, you don't always know what the right question is, but you're going to get the right answer to the question you asked. Clicking through links on the Internet reminds me of when I used to go to the library for my English degree, and the book I was looking for was not the right one. It was the one on the shelf next to it. And that curiosity drives learning and also serendipity.

## 2026-12-13 — First night in clinic (v2.9.7)

Families can enter a real baseline night or start tonight without creating a missing night. First-entry prompts explain the paired times and known wakings. Existing summary and plan calculations are unchanged. See [evidence and pilot handoff](docs/first-night.md). Rebuilt demo and www, bumped cache and package versions. All 63 automated tests passed, including three new onboarding tests. Phone usability checks remain open.

Review fixes before merge (same version). Changing lights out or final waking on a later night used to overwrite the carried-over sleep onset and rising times, which quietly turned 30 minutes of latency into zero. Carried times now stay unless the new time is later, and the hints return whenever a pair matches. "Start with last night" moved up, with the reminder and privacy notes in their own card below it. Families who start tonight are offered the daily reminder. The report names the first saved entry and leaves it out of the next-day logging count. All 69 tests passed, six of them new.

## 2026-12-13 — Clinic assignment and return (v2.10.0 candidate)

The family diary now follows a defined window from first entry through return. The supervised baseline stays in the clinical summary. The next 14 nights drive progress, reminders and logging quality. New entries require a waking response and unchanged times prompt a check. Unknown wakings leave dependent measures unavailable. Share offers a bounded MyChart summary and full reports. Updated both CSVs and the REDCap dictionary.

[Staff walkthrough and pilot observation sheet](docs/clinic-onboarding.md) · [Engineering handoff and unverified device checks](docs/clinic-review.md). Rebuilt demo and native web assets. Synthetic tests include missed evenings, restoration, uncertainty, date boundaries and the final morning.

Review fixes before merge (same version). The button for last night moved to the top of the Diary tab, and last night is no longer called missed before the day is over. Sharing leads once the final morning has passed and stays available after Continue recording. A cancelled calendar event can be set again. Restoring into an empty icon keeps the backup's dates, and erasing a diary clears its dates. Delayed starts and repeat periods now ask for a first evening. The short MyChart summary gained variability and one line per night. Home Screen installation is the usual way to start, with the browser as fallback. Feature freeze for the pilot after this.

Same day, after Craig's decisions: the short MyChart message went back to statistics plus the dates of missed and unknown nights, and the Share screen now asks for the PDF as a second step, with email as the fallback. The iPhone install steps were wrong for current Safari, where Share sits inside the ••• menu, so those were corrected. Checked in the iPhone simulator.

## 2026-12-14 • Woodland design for review (2.10.1)

Craig chose a woodland line drawing with a sunrise for morning entry and a moon for night tracking. The scene follows local time independently of the device theme. Kept the website type and palette, strengthened warning contrast, and used shapes and stripes to reduce dependence on color. Updated the web icons and kept the morning entry ahead of the progress count. No changes to clinical formulas. All 98 tests passed in New York and Tokyo time. See [review notes](docs/woodland-review.md) for outstanding phone, onboarding and print checks.

Review fixes before merge (same version). Scrolled text ran through the clock on an installed iPhone, because the new header scrolls away. A solid strip now sits behind the status bar. The pale edge around plan targets covered the arrows on nights that met the plan, so it now sits under them. From midnight to 4 am the diary asked about the night still in progress, and one tap could mark it forgotten. Live tracking now leads until 4 am and the morning question waits. Reports and exports are unchanged.

## 2026-12-14 • Night wakings and pre-pilot fixes (2.11.0)

The review's biggest gap was that a parent up at 2 am had nowhere to record it. Right now has two new buttons, "Woke up in the night" and "Back to sleep". The times go into the same draft as lights out, and the morning form starts from them. There is no running timer. A waking with no second tap is never guessed: the form asks how long, or says to enter it as the wake-up time if the child stayed up.

Setup is shorter on a first visit, so "Add last night" is about 250 px higher. Families who start tonight see Lights out now first that evening. The header and the card now count the same nights. Field outlines measure 3.3:1. At 200% zoom all four tabs fit and nothing runs off the side. Smaller fixes: summary figures, the PDF chart heading, softer edges on the drawing, and a browser bar color that matches the header.

No changes to clinical formulas, reports or exports. A synthetic 14-night run matched version 2.10.0 exactly. All 114 tests passed in New York, Tokyo and UTC time, 13 of them new. The iPhone simulator caught a double tap on Lights out now recording a false waking, so the waking button now waits 10 minutes after lights out. Reminders are next. Still to check: physical phones, Android, VoiceOver and TalkBack.

## 2026-12-17 • Apple Calendar button fixed for real iPhones (2.11.1)

On Craig's iPhone (Home Screen app), "Add to Apple Calendar (iPhone)" did nothing: the screen blinked and no Add to Calendar sheet appeared. The Google button worked. The button opened a calendar file written into the link itself (a data: link). The iPhone simulator had accepted that, but WebKit refuses to open a data: link as a page ("Not allowed to navigate top frame to data URL"), and a real phone followed that rule.

The button is now an ordinary link on the site, `reminders/0730.ics?s=…&n=…`. The service worker answers it with the calendar file, built on the phone exactly as before: first reminder tomorrow, ends after the last assigned morning, same UID so a second tap finds the same event. Nothing is sent anywhere and the file is never cached. If no service worker is running (some in-app browsers, or the first seconds of a first visit), the site's own fixed `reminders/HHMM.ics` answers: the same daily reminder with no end date. `npm run build` makes those eight files from the worker's own builder.

5 new tests (119 in all) check that the link is no longer a data: link, that the worker's file matches `calIcs()` with and without an assignment, that bad links fall through untouched, and that the fixed files exist. All pass in New York, Tokyo and UTC time. Not checked: a real iPhone (Safari, Home Screen app, a link opened from another app), and whether iOS hands a file made by a service worker to Calendar the way it hands a file from the site. If it doesn't, the fixed files are the fallback plan.

## 2026-12-23 • Calendar reminder rings at the time the family picked (2.11.2)

On Craig's iPhone the Apple Calendar reminder from 2.11.1 showed 2:00 AM instead of 7:00 AM ("Sleep diary (about a minute)", Dec 23, repeating 14 times, Eastern time). The calendar file gave the start as a clock time with no time zone, and the phone read it as UTC: 7:00 UTC is 2:00 AM in New York. Every reminder added from the diary could ring 4 to 5 hours early in the Eastern zone, in the middle of the night.

The event now names the phone's time zone (`DTSTART;TZID=America/New_York:…`) and the file carries that zone's offsets and daylight-saving changes (a VTIMEZONE block taken from the phone's own time zone data, for the year before through the year after the first reminder). The Google Calendar link names the zone too (`ctz`). The fixed fallback files in `reminders/` use New York time. A family who travels keeps the reminder at home time.

Also in this release:
- One event per phone. The UID is now a random token kept on the phone, not the dates and time, so adding the reminder again with a new time or new dates can replace the old event. Whether iOS replaces it or adds a second one still needs checking on a real phone.
- Setup says what the button will add before it is tapped: "Daily at 7:00 AM, starting tomorrow, through Wed, Jan 6 (14 mornings)". It updates when the time changes.
- A phone that added a reminder before this release sees a warning in Setup and on the Diary tab that the reminder may ring at the wrong time, with the steps to delete it and add it again.

8 new tests (127 in all) check that the event never starts without a zone, that the file carries the zone's rules (New York, Tokyo and Sydney), that the worker uses the zone in the link or the phone's own, that the helpers in `index.html` and `sw.js` are the same code, that the UID stays the same across a new time and new dates, the Google link's zone, the summary line and the warning. All pass in New York, Tokyo and UTC time. Not checked: a real iPhone. Before families use it, add the reminder on an iPhone and confirm the event shows the picked time and repeats; then add it again with another time and see whether iOS replaces the event or adds a second.
