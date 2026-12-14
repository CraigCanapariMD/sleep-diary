# Woodland diary review • 2.10.1

Compare this branch with v2.10.0 using made-up data only. The goal is to let a tired parent find the next action immediately. Keep clinical results, sharing and stored diaries unchanged.

## Walk through with a parent

1. Open on a small phone (try 390 × 664 and 320 × 568). Follow the existing [clinic onboarding guide](clinic-onboarding.md). Have the parent open the installed icon, enter last night with staff, and point to what they will tap tomorrow. Record any extra scrolling, hesitation or coaching.
2. At 7:15 am with a reminder still unset, check that “+ Add last night” is visible above the tabs. Try a partial draft and a missed day. Confirm the count, the double ring for the night to enter, the dashed gap and recorded checks.
3. After saving yesterday, try 8 pm. Live tracking should lead during active recording. Check a draft across midnight and the return at 4 am. Until 4 am, live tracking leads and the diary does not ask about the night in progress. Make sure changing tabs preserves unsaved entries.
4. Finish the assignment, skip the final night, then continue recording. Check sharing remains easy to find and compare reports and exports for identical entries.

## Check on devices before merging

- Check iPhone Safari, installed iPhone and Android. Test a clean install and an update with saved synthetic nights. Existing icons may be cached. Web icons changed. Native store artwork is unchanged.
- Try both themes at 03:59, 04:00, noon and 17:00 local time. Expect moon, sunrise, daytime sun and moon respectively. Check a locked phone on resume. The clock selects the drawing and the theme selects the ink.
- Test large text, grayscale, red-green color vision simulations and VoiceOver. Check choices, warnings, dates, chart targets, solid night sleep and striped naps. Print a report with a nap and a plan. Check the pattern and legend in grayscale.
- Calculated primary button text contrast is 6.43:1 in light mode and 6.78:1 in dark mode. These are token pair checks only.

## Automated checks

Run npm run build and npm test. The 101 tests passed in America/New_York and Asia/Tokyo. The six new tests cover time boundaries, morning, bedtime and overnight action order, independent nap patterns, chart arrows over plan targets, and the iPhone status bar strip. The DOM harness cannot verify visual layout. Chrome could not launch in the build environment. Device checks above remain open.
