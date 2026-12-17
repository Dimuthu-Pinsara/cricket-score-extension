# Live cricket score extension

Build a Chrome Manifest V3 extension for ODI and T20 matches first. Clicking the toolbar icon opens a match picker. Choosing a match displays a dockable live banner over the current webpage. Use the Google scorecard screenshot as the visual reference. I found no documented public Google API or embed for this specific card. A changing total alone cannot reliably identify a four, four extras, or several deliveries received together.

## 1. Validate the data feed

Trial Sportmonks with one India or Sri Lanka fixture. Request innings totals, batting and bowling scorecards, current player identities and deliveries with score details. Verify striker, non-striker and current bowler transitions against a live over change. Confirm coverage for the intended competitions, stable delivery IDs, boundary and extras fields, update delay, quota, price, and permission to display the feed publicly. Capture an over including a boundary or wicket. Proceed to live integration once that sample can drive the score and animation together. [Cricket API](https://www.sportmonks.com/cricket-api/) · [Coverage and plans](https://www.sportmonks.com/cricket-api/plans-pricing/)

## 2. Build a replayable scorecard

Start with a local TypeScript fixture based on the screenshot. Show India at 320/4 after 39.3 overs, Sri Lanka yet to bat, the toss, current run rate and series position. Add a match selector, recent deliveries and a last-updated time. Treat 39.3 as 39 overs and three legal balls. Provide innings-break, chase, rain-delay, final-result and no-live-match views.

Show the batting team’s runs/wickets, overs and “1st innings” or “2nd innings”. Show both batters by name with runs and balls faced, mark the striker, and show the current bowler by name with wickets taken and runs conceded. Update these fields together from the same match snapshot. Use the individual bowling figures for wicket credit, including when a run-out increases only the team wicket count.

Inject a fixed-position banner on the selected ordinary webpage using a content script and an isolated shadow root. Provide a drag handle that snaps to the nearest viewport edge and keyboard-accessible Top, Left, Right and Bottom controls. Save the chosen edge in extension storage. Top and bottom use a horizontal strip, while left and right stack the same fields vertically. Reflow on window resize and keep the hide and move controls reachable.

## 3. Connect the extension

Use a small server with two read endpoints, GET /matches/live and GET /matches/:id. Keep the provider key on the server. Cache each followed match and coalesce concurrent requests so ten viewers share one upstream refresh. Start with a 15-second refresh while the banner is visible, then tune against measured feed cadence and quota. Stop refreshing completed matches. On failure, retain the last score, show its age and retry with backoff. Use activeTab and scripting for user-triggered injection. Bundle the banner UI and animations locally and restrict network host permission to the backend.

## 4. Animate confirmed deliveries

Use the provider innings total as the score of record. Track deliveries by match, innings and delivery ID. On opening or reconnecting, display the current snapshot immediately. During continuous viewing, animate new deliveries once in feed order. For a four, roll an illustrated ball to the boundary. For a six, arc it over the rope. For a wicket, reveal the dismissal and batter. Show runs and extras as chips, preserving both outcomes on a compound delivery. Use generic paths and label them as illustrations. Correct revised events in place. Offer text-only feedback for reduced motion.

## 5. Verify and release

Replay the sample over twice and check that each delivery animates once. Exercise consecutive wides with the same ball number, a no-ball boundary, a corrected wicket, an innings change, a dropped connection and reopening mid-over. Check that scores match provider snapshots, stale data is visibly marked and reduced-motion mode conveys each outcome. Drag and keyboard-dock to all four edges on wide and narrow windows. Reopen the banner and verify the saved edge. Check both batter scores, striker changes and bowler figures across a wicket and an over change. Test an unpacked build through the toolbar during a covered live match and measure the delay from first observation in the feed to display. Package for the Chrome Web Store after verifying feed rights and production quota.

The first milestone is a movable banner that replays one over offline. The live milestone is the same banner following a real fixture through the backend.
