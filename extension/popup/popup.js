import { analyse, weekStart } from "../lib/analysis.js";
import { readVisits } from "../lib/history.js";

const WEEKS = 4;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = Array.from({ length: 24 }, (_, h) => `${h}h`);
const $ = (id) => document.getElementById(id);
const percent = (value) => (value === null ? null : Math.round(value * 100));

let weeks = [];
let shownWeek = 0; // 0 is this week, 1 last week, ...
let shownDay = null; // index into the week's days, or null for the week view
let chart;

function weekTitle(index) {
  if (index === 0) return "This week";
  if (index === 1) return "Last week";
  return `${index} weeks ago`;
}

function dayTitle(week, day) {
  const date = new Date(week.start);
  date.setDate(date.getDate() + day);
  return date.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

function verdict(average) {
  if (average === null) return "No browsing to score yet.";
  if (average >= 0.65) return `${percent(average)}% productive. Keep up the good work!`;
  if (average >= 0.45) return `${percent(average)}% productive. Not bad, but there's room to focus.`;
  return `${percent(average)}% productive. Time to close a few tabs!`;
}

function draw(labels, points, tooltip) {
  chart?.destroy();
  chart = new Chart($("chart"), {
    type: "line",
    data: {
      labels,
      datasets: [{
        data: points,
        borderWidth: 3,
        borderColor: "#6d4ea7",
        backgroundColor: "rgba(109, 78, 167, 0.1)",
        tension: 0.4,
        fill: true,
        pointHoverRadius: 8,
        spanGaps: false,
      }],
    },
    options: {
      animation: { duration: 300 },
      scales: { y: { min: 0, max: 100, ticks: { callback: (value) => `${value}%` } } },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { title: (items) => `${items[0].raw}% productive`, label: tooltip } },
      },
      onClick: (_event, elements) => {
        // Redraw after Chart.js finishes handling this click: it still uses the old chart.
        if (shownDay === null && elements.length) setTimeout(showDay, 0, elements[0].index);
      },
    },
  });
}

function show(average, good) {
  $("summary").textContent = verdict(average);
  $("good").hidden = !(average !== null && good);
  $("bad").hidden = !(average !== null && !good);
}

function showWeek(index) {
  shownWeek = index;
  shownDay = null;
  const week = weeks[index];
  $("title").textContent = weekTitle(index);
  $("back").hidden = true;
  $("previous").disabled = index === weeks.length - 1;
  $("next").disabled = index === 0;
  $("hint").textContent = week.visits ? "Click a day to see it hour by hour." : "";
  show(week.average, week.average >= 0.5);
  draw(DAYS, week.days.map((day) => percent(day.average)), (item) => {
    const day = week.days[item.dataIndex];
    return `${day.visits} visits · ${day.sites.join(", ")}`;
  });
}

function showDay(index) {
  shownDay = index;
  const week = weeks[shownWeek];
  const day = week.days[index];
  $("title").textContent = dayTitle(week, index);
  $("back").hidden = false;
  $("previous").disabled = $("next").disabled = true;
  $("hint").textContent = "";
  show(day.average, day.average >= 0.5);
  draw(HOURS, day.hours.map((hour) => percent(hour.average)), (item) => {
    const hour = day.hours[item.dataIndex];
    return `${hour.visits} visits · ${hour.sites.join(", ")}`;
  });
}

$("back").onclick = () => showWeek(shownWeek);
$("previous").onclick = () => showWeek(Math.min(shownWeek + 1, weeks.length - 1));
$("next").onclick = () => showWeek(Math.max(shownWeek - 1, 0));

async function start() {
  try {
    const now = Date.now();
    const from = weekStart(now) - (WEEKS - 1) * 7 * 24 * 60 * 60 * 1000;
    weeks = analyse(await readVisits(from, now), { now, weeks: WEEKS });
    document.body.classList.add("ready");
    showWeek(0);
  } catch (error) {
    console.error(error);
    $("summary").textContent = `Couldn't read your history: ${error.message}`;
  } finally {
    $("overlay").classList.add("done");
  }
}

start();
