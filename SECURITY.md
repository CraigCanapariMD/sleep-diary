# Security policy

Pediatric Sleep Diary is a source-available web app (plus a Capacitor native
shell) maintained by Craig Canapari, MD. It is **not a Yale application** and
is not run, hosted or reviewed by Yale.

## Reporting a problem

If you find a security or privacy problem, please **do not open a public
issue**. Email **canapari@gmail.com** with:

- what you found and where (file, line, or the steps to see it),
- what someone could do with it,
- your name or handle if you would like credit.

You should get a reply within 7 days. Please give us a reasonable time to
fix it before you talk about it in public. Use made-up data only: never send
real patient or family information.

## What data the app holds

- **Everything stays on the device.** Diary entries, the child's initials,
  age group, clinician plan and settings are saved in the browser's
  IndexedDB (with a localStorage copy) on the family's own phone or
  computer, or in the native app's storage. There is no server, no account,
  no analytics and no tracking.
- **Nothing is sent unless the family chooses to.** Data leaves the device
  only when the family exports it themselves: a backup file, a printed or
  PDF report, a text summary they paste into a patient portal, or a REDCap
  CSV for a study. The family picks where each one goes.
- **Optional Google Drive backup is off.** The code exists but stays
  inactive unless `GOOGLE_CLIENT_ID` is set in `index.html`. If it is ever
  turned on, the backup goes to the family's own Google Drive with a
  `drive.file` token (the app can see only the one file it creates).
- **No names.** The app asks for initials and an age group, never a name or
  date of birth.
- The app is served from GitHub Pages
  (`craigcanaparimd.github.io/sleep-diary`). GitHub may keep ordinary web
  server logs (such as IP addresses) when the page loads; the app itself
  sends GitHub nothing.

## Built-in protections

- A Content-Security-Policy in `index.html` lets the page run only its own
  inline script (allowed by hash) and load nothing from other sites. The
  policy is written by `npm run build` (`scripts/build.mjs`).
- Plan links (`#plan=`) are read from the URL fragment, which browsers never
  send to the server, and are removed from the address bar once read.
- The service worker caches only the app's own files.

## Supported versions

Only the **latest version on the `main` branch** (the one live on GitHub
Pages) gets security fixes. Installed copies update on the next online
visit. Tagged pilot builds are frozen snapshots for review; a fix is made on
`main` and shipped as a new version and tag.

| Version | Supported |
| ------- | --------- |
| 2.9.x (current) | Yes |
| Older than 2.9.0 | No: update to the latest |
