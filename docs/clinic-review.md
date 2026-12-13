# v2.10.0 · Clinic pilot review

Read [staff onboarding](clinic-onboarding.md) first. Review this branch against main. Please flag issues by impact and reproduce them with synthetic data before merging. Keep the clinic pilot focused on collecting and returning diaries.

## Decisions and implementation choices

- A new child defaults to 14 consecutive evening dates. Other choices are 7, 1–365 custom nights and open-ended. The date is anchored on the first committed setup, duration or start-date change, deferral, calendar action, live recording or save. Just opening a URL does not enroll a family. For a delayed start, use **Change first evening** in Setup. The treatment plan date is independent.
- A pre-existing diary with entries, skips or live data remains open-ended until configured. The assignment travels in backup data. A merge keeps an existing local assignment. There is one current window per child. Changing the window reclassifies dates without removing entries. Continue recording dismisses the completion prompt and retains the original window.
- A night counts as recorded when saved with the four required times. Inconsistent clock sequences remain flagged and excluded from timing averages. A missing night is an elapsed assigned evening without a complete entry, even if marked forgotten. Drafts are separate. Finishing is date-driven, even if a family misses nights.
- Next-day logging means the original save date is the day after the assigned evening in the device’s local time. Morning means before noon. Edits do not reset that timestamp. The first assigned entry counts even when no baseline was entered. Open-ended diaries retain the earlier logging method. A report cannot tell whether staff helped or whether a family sent it.
- The short MyChart report includes assigned evenings and the single preceding night if present. It omits free-text notes. Full reports, chart and CSV span the whole diary, including later entries. Review the scope with families who reuse a diary. Existing weekly efficiency groups still start at the first recorded night.
- On new nights a waking answer is required. Identical core times copied from a previous night need confirmation. A known waking needs time and duration. Choosing No or Not sure after typing a waking requires confirmation before clearing it. No means no known wakings. Legacy entries without a row retain historical zero values and export as legacy.
- Not sure preserves four clock times, latency, time in bed, midpoint, naps and quality. Exclude the night from WASO, waking and help counts, night and 24-hour sleep, both efficiency measures, weekly sleep means and regularity comparisons. A dashed interval appears on the chart. The 24-hour mean also requires known nap status. Missing values export as empty cells, with waking_status in both CSV formats. Update the REDCap dictionary before importing. Older app versions do not understand this field.
- Calendar events are optional and scheduled from tomorrow through the morning after the last night. Calendar links contain no diary URL. Opening the setup link cannot verify an alert was saved. Continuing does not extend a previously saved event. Open-ended reminders recur until stopped. The optional native shell uses a device-wide reminder with up to 60 individual scheduled mornings per finite period. Longer assignments should use a calendar. No new server, telemetry, patient upload or automatic MyChart delivery.

## Review before pilot

Run `npm test` and `npm run build`. The Node harness exercises the diary script with a simulated DOM, clock and storage. It cannot validate the phone or receiving system. Use a synthetic case and an approved test destination for these checks.

| Exercise | Expected observation |
|---|---|
| Scan on iPhone, open the new icon, save a baseline, exit and reopen. Repeat with Android and a browser-only family. | Same child and date return. Baseline appears with 0/14. A day later the first independent morning counts. |
| Defer, close, skip two days, return. Try an existing diary and switch children. | The window stays anchored. Missed nights appear. No other child inherits the assignment. |
| Try 8 pm lights out, 8:30 asleep, 6:30 awake, 6:45 out. Change waking answers. | No gives 10 hours of sleep. One 30-minute waking gives 9.5 hours. Unknown keeps 30-minute latency and omits duration. Check Summary, PDF, text and both CSVs. |
| Save, cancel or decline calendar setup. Check tomorrow’s alert and the final occurrence. | No indefinite series for the 14-night assignment. A cancelled event needs another attempt. Verify Calendar directly. |
| Return on the final morning with missing nights and a bedtime draft. | Finish the last night, share a partial diary and continue. Check the copied summary against the actual receiving field and the PDF for wrapping or clipping. Verify the recipient can open it. |
| Test large text, narrow screens, VoiceOver or TalkBack, and airplane mode after first load. | All actions remain reachable and entry survives reopening. Document assistance and failure points. |

The automated suite covers the calculations and simulated flows. Physical-device reminders, installation, clipboard behavior, PDF layout, MyChart transport and time to complete remain field checks.

