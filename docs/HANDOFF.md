# Handoff — pre-security-review build (Sept–Oct 2026)

Read this first, then BUILDLOG.md (last 3 entries) for conventions. Repo is
source of truth for build state.

## Context (short)

- Yale ITS new-project security review. ~6-week review, roughly monthly intake,
  starts from a written project description. Target: submit October 2026.
  Intake date: TBD (Trevor Brown sending link) — this sets the freeze date.
- **Whatever build is submitted is what gets reviewed.** Finish the items
  below, then freeze and tag a clinic release. No feature work after the tag.
- Questions raised in the review meeting: reminders, children 13+ (proxy),
  pen test, Google Drive backup.

## Conventions (from BUILDLOG)

- Every user-visible change: bump `CACHE_VERSION` in index.html, rebuild demo
  and `www` (`npm run build`), add a BUILDLOG entry.
- Fade math in plan.html `fadeInfo()` mirrors `planTargets()` in index.html —
  keep the two in sync.
- Say "source-available", never "open source".
- Ask Craig before changing clinical content or defaults.

## Work, in order

> **Superseded 2026-11-09 by [ROADMAP.md](ROADMAP.md).** The intake date is
> still unset, so Phase 1 (data shape + data quality) comes first and goes in
> before the freeze. Steps 1 and 3 below are now ROADMAP Phase 2 items; step 2
> is decided in ROADMAP D2 (a *morning* reminder .ics, plus a chronotherapy
> schedule .ics generated in the family's diary, not in plan.html); steps 4–5
> are ROADMAP Phase 3. The detail below is kept as the security-review checklist.

### 1. CBT-I draft templates — test and finish (code already in, uncommitted)
- plan.html: `restrict` (sleep restriction) and `stimulus` (stimulus control)
  in `PROTOCOLS`, flagged `draft:true`. Draft = warning banner, link/QR/handout
  disabled (`isDraft` in `render()`).
- To do: browser-test switching templates (banner shows/hides, buttons
  re-enable, QR redraws when switching back to a live template); check the
  Print button can't bypass the gate; commit.
- **Leave all [TBD] parameters as placeholders** — window rules, minutes,
  nap rules await Craig's review with Dr. Garay.
- Sleep efficiency stays as-is: TST ÷ (lights out → out of bed). No change.

### 2. Calendar reminders (.ics) — answers the reminder question with no server
- Diary: "Add nightly reminder to my calendar" → downloads a recurring .ics
  (daily, at a chosen time, to fill in the diary).
- plan.html chronotherapy (and any fade plan): optional .ics with each night's
  bedtime target as events over the shift.
- Generated client-side only. No network calls.

### 3. Young-child plans (cut first if time runs short)
- Existing: fading, graduated extinction, camping out. Add: **bedtime pass**
  (age 2+) and **bedtime game** (adapted version for under 2). Draft-flag them
  with [TBD] clinical text for Garay review.
- Open (don't build): crying tracking; whether camping out steps via the
  nightly checklist.

### 4. Security pass (last, right before freeze)
- Remove inert consultant-sync code from the clinic build (`SYNC_ENDPOINT`
  and its fetch paths) — keep it recoverable in git history / a branch.
- Keep Google Drive backup off (`GOOGLE_CLIENT_ID` empty).
- Add CSP `<meta>` to index.html and plan.html (no external origins needed).
- Review untrusted inputs: `#plan=` fragment decode and JSON restore —
  everything rendered via textContent/esc(), no innerHTML of raw input.
- Add in-app disclaimer: not a Yale/YNHH application, not monitored, not for
  urgent or emergency communication.
- Add SECURITY.md with disclosure contact (canapari@gmail.com).
- Then: tag `clinic-v1.0`, note the tag in BUILDLOG.

### 5. Deliverables for the submission (after tag)
- One-page project description + data-flow diagram (every network call:
  GitHub Pages static hosting only).

## Deferred — NOT in the reviewed build (see README roadmap)
- Parent view (<13) / teen view (13+); "got into bed" time; medication and
  nightmare fields; CBT for nightmares / narcolepsy.
- Sleep Well Be Well research fork (weekly parent feedback, bedtime goal
  15 min earlier weekly ×3 if mean bedtime >9 pm, actigraphy validation,
  REDCap logging). Ownership question with Yale Ventures must be settled
  before any code — Craig has 2.5% FTE on the grant.
