# Credit-free nutrition and glucose analysis

## What will change
- Correct Maitrali’s saved health context so she is not treated as diabetic, while retaining her arthritis/pain context.
- Replace AI nutrition estimation with a deterministic Indian-food nutrition table, serving-size parsing, and source adjustments for home/parcel/dine-in meals.
- Replace AI nutrition insights with rule-based summaries calculated from the user’s food, water, and supplement logs; remove paid AI calls and AI wording from the interface.
- Improve Kedar’s CGM page with spike detection, daily and meal-time patterns, variability and time-in-range trends across the Libre history available through LibreLinkUp.
- Add clear data-coverage messaging so 14/30/90-day analysis reports exactly how many days were fetched rather than implying unavailable history exists.

## Technical details
- Keep all nutrition calculations client-side and deterministic; no AI gateway or paid model calls.
- Use each signed-in user’s isolated records and enable CGM analysis only where Libre sync is enabled.
- Treat glucose analysis as pattern guidance, not diagnosis or insulin-dosing advice; preserve Libre’s own alarms as the safety-critical source.
- Verify with focused tests/build checks and update the project progress tracker.
