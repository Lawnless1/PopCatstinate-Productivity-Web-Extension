import assert from "node:assert/strict";
import { test } from "node:test";
import { analyse, scorePage, siteName, weekStart } from "../extension/lib/analysis.js";

const at = (text) => new Date(text).getTime();

test("site names ignore subdomains and shared suffixes", () => {
  assert.equal(siteName("https://docs.github.com/en"), "github");
  assert.equal(siteName("https://www.bbc.co.uk/news"), "bbc");
  assert.equal(siteName("http://localhost:3000/"), "localhost");
  assert.equal(siteName("chrome://settings"), null);
  assert.equal(siteName("not a url"), null);
});

test("pages are scored from the table, then from hints", () => {
  assert.equal(scorePage("https://github.com/x"), 0.92);
  assert.equal(scorePage("https://example.org/api/reference"), 0.85);
  assert.equal(scorePage("https://example.org/", "Funny memes"), 0.2);
  assert.equal(scorePage("https://example.org/"), 0.5);
  assert.equal(scorePage("chrome://newtab"), null);
});

test("weeks start on Monday at midnight", () => {
  assert.equal(weekStart(at("2026-12-17T15:00")), at("2026-12-14T00:00")); // a Thursday
  assert.equal(weekStart(at("2026-12-14T00:00")), at("2026-12-14T00:00"));
  assert.equal(weekStart(at("2026-12-13T23:59")), at("2026-12-07T00:00")); // a Sunday
});

test("visits are averaged by week, day and hour, newest week first", () => {
  const scores = { work: 1, fun: 0 };
  const weeks = analyse([
    { url: "https://work.com/a", time: at("2026-12-15T09:10") }, // Tuesday this week
    { url: "https://fun.com/b", time: at("2026-12-15T09:40") },
    { url: "https://work.com/c", time: at("2026-12-15T14:00") },
    { url: "https://fun.com/d", time: at("2026-12-08T20:00") }, // Tuesday last week
    { url: "https://work.com/e", time: at("2026-11-01T10:00") }, // too old
    { url: "https://work.com/f", time: at("2026-12-17T16:00") }, // in the future
    { url: "chrome://history", time: at("2026-12-15T10:00") }, // not a web page
  ], { now: at("2026-12-17T15:00"), weeks: 2, scores });

  assert.equal(weeks.length, 2);
  const [thisWeek, lastWeek] = weeks;
  assert.equal(thisWeek.start, at("2026-12-14T00:00"));
  assert.equal(thisWeek.visits, 3);
  assert.equal(thisWeek.average, 2 / 3);
  assert.equal(thisWeek.days[1].hours[9].average, 0.5);
  assert.deepEqual(thisWeek.days[1].hours[9].sites.sort(), ["fun", "work"]);
  assert.equal(thisWeek.days[1].hours[14].average, 1);
  assert.equal(thisWeek.days[1].hours[10].average, null);
  assert.equal(thisWeek.days[0].average, null);
  assert.deepEqual(thisWeek.sites, ["work", "fun"]);
  assert.equal(lastWeek.average, 0);
  assert.equal(lastWeek.days[1].visits, 1);
});
