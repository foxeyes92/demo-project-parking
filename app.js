const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FULL = ["January", "February", "March", "April", "May", "June",
                     "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const state = {
  holidays: [],
  year: null,
  query: "",
};

function parseDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function fmtFullDate(date) {
  return `${MONTHS_FULL[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

function startOfToday() {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return t;
}

function flatten(holidays) {
  const rows = [];
  for (const h of holidays) {
    const first = parseDate(h.dates[0]);
    const last = parseDate(h.dates[h.dates.length - 1]);
    rows.push({
      year: h.year,
      name: h.name,
      start: first,
      end: last,
      span: h.dates.length,
      sortKey: first.getTime(),
    });
  }
  return rows.sort((a, b) => a.sortKey - b.sortKey);
}

function getNextHoliday(rows) {
  const today = startOfToday();
  return rows.find((r) => r.end >= today);
}

function dayDelta(target) {
  const today = startOfToday();
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function relativeLabel(target) {
  const delta = dayDelta(target);
  if (delta === 0) return "Today";
  if (delta === 1) return "Tomorrow";
  if (delta < 0) return `${-delta} day${-delta === 1 ? "" : "s"} ago`;
  return `in ${delta} day${delta === 1 ? "" : "s"}`;
}

function renderTabs(years) {
  const tabs = document.getElementById("yearTabs");
  tabs.innerHTML = "";
  for (const y of years) {
    const btn = document.createElement("button");
    btn.textContent = y;
    if (y === state.year) btn.classList.add("active");
    btn.addEventListener("click", () => {
      state.year = y;
      render();
    });
    tabs.appendChild(btn);
  }
}

function renderUpcoming(rows) {
  const card = document.getElementById("upcomingCard");
  const next = getNextHoliday(rows);
  if (!next) {
    card.hidden = true;
    return;
  }
  card.hidden = false;
  document.getElementById("upcomingDate").textContent =
    next.span > 1
      ? `${fmtFullDate(next.start)} – ${MONTHS_FULL[next.end.getMonth()]} ${next.end.getDate()}`
      : fmtFullDate(next.start);
  document.getElementById("upcomingName").textContent = next.name;
  document.getElementById("upcomingCountdown").textContent = relativeLabel(next.start);
}

function rowTag(row) {
  const today = startOfToday();
  if (row.start <= today && row.end >= today) return { text: "Today", cls: "today" };
  const delta = dayDelta(row.start);
  if (delta > 0 && delta <= 7) return { text: `in ${delta}d`, cls: "soon" };
  return null;
}

function isPast(row) {
  return row.end < startOfToday();
}

function isToday(row) {
  const today = startOfToday();
  return row.start <= today && row.end >= today;
}

function buildRow(row) {
  const el = document.createElement("div");
  el.className = "holiday-row";
  if (isPast(row)) el.classList.add("past");
  if (isToday(row)) el.classList.add("today");

  const dateCell = document.createElement("div");
  dateCell.className = "holiday-date";
  const day = document.createElement("span");
  day.className = "day";
  day.textContent =
    row.span > 1 ? `${row.start.getDate()}–${row.end.getDate()}` : row.start.getDate();
  const month = document.createElement("span");
  month.className = "month";
  month.textContent = MONTHS[row.start.getMonth()];
  dateCell.appendChild(day);
  dateCell.appendChild(month);

  const info = document.createElement("div");
  info.className = "holiday-info";
  const name = document.createElement("span");
  name.className = "holiday-name";
  name.textContent = row.name;
  const weekday = document.createElement("span");
  weekday.className = "holiday-weekday";
  weekday.textContent =
    row.span > 1
      ? `${WEEKDAYS[row.start.getDay()]}–${WEEKDAYS[row.end.getDay()]}`
      : WEEKDAYS[row.start.getDay()];
  info.appendChild(name);
  info.appendChild(weekday);

  el.appendChild(dateCell);
  el.appendChild(info);

  const tag = rowTag(row);
  if (tag) {
    const tagEl = document.createElement("span");
    tagEl.className = `holiday-tag ${tag.cls}`;
    tagEl.textContent = tag.text;
    el.appendChild(tagEl);
  }

  return el;
}

function renderList(rows) {
  const list = document.getElementById("holidayList");
  const empty = document.getElementById("emptyState");
  list.innerHTML = "";

  if (rows.length === 0) {
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  let currentMonth = -1;
  let group = null;
  for (const row of rows) {
    const m = row.start.getMonth();
    if (m !== currentMonth) {
      currentMonth = m;
      group = document.createElement("div");
      group.className = "month-group";
      const header = document.createElement("h2");
      header.className = "month-header";
      header.textContent = `${MONTHS_FULL[m]} ${row.start.getFullYear()}`;
      group.appendChild(header);
      list.appendChild(group);
    }
    group.appendChild(buildRow(row));
  }
}

function render() {
  const allRows = flatten(state.holidays);
  const yearRows = allRows.filter((r) => r.year === state.year);
  const q = state.query.trim().toLowerCase();
  const filtered = q
    ? yearRows.filter((r) => r.name.toLowerCase().includes(q))
    : yearRows;

  const years = [...new Set(allRows.map((r) => r.year))].sort();
  renderTabs(years);
  renderUpcoming(allRows);
  renderList(filtered);
}

async function init() {
  const res = await fetch("./holidays.json");
  const data = await res.json();
  state.holidays = data.holidays;

  const years = [...new Set(data.holidays.map((h) => h.year))].sort();
  const currentYear = new Date().getFullYear();
  state.year = years.includes(currentYear) ? currentYear : years[years.length - 1];

  document.getElementById("searchInput").addEventListener("input", (e) => {
    state.query = e.target.value;
    render();
  });

  render();
}

init();
