# PopCatstinate

A Chrome extension that shows how productive your browsing has been, week by week and
hour by hour.

Everything happens in the extension. It reads your history with Chrome's `history`
permission, scores each visit, and draws the chart. Nothing is sent to a server, and
there is nothing to host or maintain.

## How pages are scored

1. **Known sites:** `extension/lib/site-scores.js` gives about 800 popular sites a score
   from 0 (distraction) to 1 (productive). Edit it to suit yourself.
2. **Hints:** for other sites, words in the address or title such as "docs", "lecture"
   or "memes" decide the score (`HINTS` in `extension/lib/analysis.js`).
3. **Everything else** scores 0.5.

A day or hour's score is the average of its visits. Pages that aren't websites, such as
`chrome://` pages, are skipped.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension` folder.
3. Click the PopCatstinate icon in the toolbar.

## Develop

There is no build step: the extension is plain JavaScript modules. Change a file, then
click the reload button on `chrome://extensions`.

`npm test` checks the scoring and grouping with Node 20 or newer. Chart.js 4.4 is
included in `extension/lib/chart.umd.js`.
