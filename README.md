# Boundary cricket extension

Boundary shows cricket scores in a full-width banner across your Chrome tabs. Load the extension directly from a clone of this repository. The offline replay works immediately. Live scores use a local Node.js server.

## Try the banner

1. In Chrome, open `chrome://extensions`, enable **Developer mode**, select **Load unpacked**, and choose the **extension** folder in this project.
2. Visit an ordinary HTTPS webpage. Open **Boundary** from the extensions menu and select **India vs Sri Lanka** under **Offline replay**.
3. Watch the sample deliveries, including a wide, four, six and wicket. Dock the full-width banner at the top or bottom by dragging the grip or using the position menu. The extension remembers the chosen edge. Select × to hide the banner across all tabs. Select the sample again to restart.

Allow Boundary site access on all sites. After you select a match, its banner appears on existing and new HTTP and HTTPS pages and survives navigation. Chrome reserves internal pages such as Settings and New Tab. The replay uses illustrative scores and needs no network connection.

## Connect live scores

Install Node.js 22 or later and get a free key from [CricketData.org](https://cricketdata.org/pricing/).

From the project root, copy `.env.example` to `.env` if you are setting up a fresh clone. Add your key after `CRICAPI_KEY=` in `.env`, then start the backend.

```sh
node --env-file=.env server/start.mjs
```

Keep the server running. Reload Boundary in Chrome after updating the extension, refresh the webpage, then open Boundary and select a match. The delayed banner shows the batting team, innings, runs, wickets and overs. It highlights score changes. Player figures and individual delivery animations are available in the offline replay.

Opening Boundary loads the provider’s fixtures for the local calendar day. Select a match to open its score banner. CricAPI includes ongoing games that started earlier, such as multi-day Tests. All tabs share one CricAPI cache and a 100-request budget per rolling 24 hours. A live T20 refreshes every five minutes and a live ODI every ten minutes for a one-page feed. Intervals scale with the number of pages fetched. Opening the picker alone refreshes at most every 15 minutes for a one-page feed. Each attempted page counts, including failed requests. The local server saves usage in `.cricapi-usage.json` so restarting preserves the budget. Other apps using the same API key have their own usage. Requests stop when no one is viewing. If a refresh fails, an open banner retains the previous score and shows its age.

Existing Sportmonks users can still set `SPORTMONKS_API_TOKEN` for detailed coverage. When both keys are set, the server selects CricAPI. Both providers use the same loopback backend on port 4381.

## Checks

Run `node --test server/*.test.mjs` from the project root.
