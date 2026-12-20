// Reads every visit in the given period from Chrome's history. Each page appears once in
// history.search, so its separate visits come from history.getVisits.
const BATCH = 200;

export async function readVisits(startTime, endTime = Date.now()) {
  const pages = await chrome.history.search({ text: "", startTime, endTime, maxResults: 0 });
  const visits = [];
  for (let i = 0; i < pages.length; i += BATCH) {
    const batch = pages.slice(i, i + BATCH);
    const results = await Promise.all(batch.map((page) => chrome.history.getVisits({ url: page.url })));
    results.forEach((pageVisits, j) => {
      const { url, title } = batch[j];
      for (const visit of pageVisits) {
        if (visit.visitTime >= startTime && visit.visitTime <= endTime) {
          visits.push({ url, title: title ?? "", time: visit.visitTime });
        }
      }
    });
  }
  return visits;
}
