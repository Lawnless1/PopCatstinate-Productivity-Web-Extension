// Turns browser history into productivity scores. Pure functions, so they can be
// tested without a browser. Nothing here leaves the computer.
import { SITE_SCORES } from "./site-scores.js";

const DAY_MS = 24 * 60 * 60 * 1000;

// Words in a page's address or title that suggest work or distraction, for sites not
// in SITE_SCORES. Checked in order; the first match wins.
const HINTS = [
  [0.85, /\b(docs?|documentation|api|reference|tutorial|course|lecture|learn(ing)?|study|homework|assignment|research|paper|journal|arxiv|wiki|leetcode|mycourses|brightspace|canvas|moodle|notion|calendar|jira|linear|figma|overleaf)\b/i],
  [0.2, /\b(game|games|gaming|meme|memes|shorts|reels|stream|streaming|anime|manga|watch|episode|movie|tv|celebrity|gossip|casino|bet|betting)\b/i],
];
const UNKNOWN_SCORE = 0.5;

// Second-level suffixes, so "bbc.co.uk" gives "bbc", not "co".
const SHARED_SUFFIXES = new Set(["co", "com", "org", "net", "ac", "gov", "edu", "ne", "or"]);

/** The main name of a site: "https://docs.github.com/x" gives "github". */
export function siteName(url) {
  let host;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    host = parsed.hostname;
  } catch {
    return null;
  }
  const labels = host.split(".").filter(Boolean);
  if (labels.length < 2 || /^\d+$/.test(labels.at(-1))) return host; // localhost, IP addresses
  const shared = labels.length > 2 && labels.at(-1).length === 2 && SHARED_SUFFIXES.has(labels.at(-2));
  return labels.at(shared ? -3 : -2).toLowerCase();
}

/** A score from 0 (distraction) to 1 (productive), or null for pages that don't count. */
export function scorePage(url, title = "", scores = SITE_SCORES) {
  const site = siteName(url);
  if (!site) return null;
  if (Object.hasOwn(scores, site)) return scores[site];
  const text = `${url} ${title}`.replace(/[-_./?=&+]/g, " ");
  for (const [score, pattern] of HINTS) if (pattern.test(text)) return score;
  return UNKNOWN_SCORE;
}

/** Midnight at the start of the Monday of the week containing `time`, in local time. */
export function weekStart(time) {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date.getTime();
}

const average = (bucket) => (bucket.count ? bucket.total / bucket.count : null);
const topSites = (bucket, limit = 3) =>
  [...bucket.sites].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([site]) => site);

function newBucket() {
  return { total: 0, count: 0, sites: new Map() };
}

function add(bucket, score, site) {
  bucket.total += score;
  bucket.count++;
  bucket.sites.set(site, (bucket.sites.get(site) ?? 0) + 1);
}

/**
 * visits: [{ url, title, time }] with time in milliseconds.
 * Returns the last `weeks` weeks, newest first. Each week, day and hour has the
 * average score of its visits (null when there were none) and its most visited sites.
 */
export function analyse(visits, { now = Date.now(), weeks = 4, scores = SITE_SCORES } = {}) {
  const firstWeek = weekStart(now);
  const result = Array.from({ length: weeks }, (_, index) => {
    const start = weekStart(firstWeek - index * 7 * DAY_MS + DAY_MS / 2); // safe across clock changes
    return {
      start,
      bucket: newBucket(),
      days: Array.from({ length: 7 }, () => ({
        bucket: newBucket(),
        hours: Array.from({ length: 24 }, newBucket),
      })),
    };
  });

  for (const { url, title, time } of visits) {
    if (time > now) continue;
    const week = result.find((w) => time >= w.start);
    if (!week || time >= week.start + 8 * DAY_MS) continue;
    const score = scorePage(url, title, scores);
    if (score === null) continue;
    const date = new Date(time);
    const day = week.days[(date.getDay() + 6) % 7];
    const site = siteName(url);
    add(week.bucket, score, site);
    add(day.bucket, score, site);
    add(day.hours[date.getHours()], score, site);
  }

  return result.map((week) => ({
    start: week.start,
    average: average(week.bucket),
    visits: week.bucket.count,
    sites: topSites(week.bucket),
    days: week.days.map((day) => ({
      average: average(day.bucket),
      visits: day.bucket.count,
      sites: topSites(day.bucket),
      hours: day.hours.map((hour) => ({ average: average(hour), visits: hour.count, sites: topSites(hour) })),
    })),
  }));
}
