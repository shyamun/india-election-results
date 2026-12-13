"use strict";
// India Election Results: a static page that reads data/index.json and
// data/elections/<id>.json. No build step and no libraries.

const $app = document.getElementById("app");
const cache = new Map();
let INDEX = null;
const listState = { q: "", type: "", state: "", decade: "" };

const COLORS = {
  BJP: "#f28c28", INC: "#1fa4e0", AAP: "#0a4d8c", AITC: "#20c997", CPM: "#d62728", CPI: "#b22222",
  SP: "#e2312d", BSP: "#2a3eb1", DMK: "#c8102e", ADMK: "#2e8b57", TDP: "#f2d500", YSRCP: "#1569c7",
  JD_U: "#2c7a3f", "JD(U)": "#2c7a3f", JDU: "#2c7a3f", RJD: "#0b6623", SHS: "#ff6f00", SS: "#ff6f00",
  NCP: "#00a0a0", BJD: "#3a8f3a", TRS: "#e754a2", BRS: "#e754a2", IUML: "#118c4f", JMM: "#2e7d32",
  INLD: "#1b5e20", JKN: "#c62828", JKNC: "#c62828", AGP: "#5c9ded", NPP: "#f7a10c", SKM: "#d81b60",
  IND: "#9e9e9e", JNP: "#6d4c41", JD: "#2e7d32", BLD: "#795548", CPI_M: "#d62728", NDPP: "#8e24aa",
  MNF: "#3949ab", ZPM: "#00897b", NPF: "#6a1b9a", AIMIM: "#136207", LJPRV: "#00838f", RLD: "#006400",
};
const palette = ["#7b61ff", "#00a3a3", "#c2185b", "#8d6e63", "#5e7d1a", "#ef6c00", "#455a64", "#ad1457"];
function color(p) {
  if (COLORS[p]) return COLORS[p];
  let h = 0; for (const ch of p) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
}

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => (n == null ? "–" : Number(n).toLocaleString("en-IN"));
const pct = (n) => (n == null ? "–" : Number(n).toFixed(2) + "%");
const norm = (s) => String(s || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");
const TYPE = { lok_sabha: "Lok Sabha", assembly: "Assembly", local: "Local body" };

function hl(text, q) {
  const e = esc(text);
  if (!q) return e;
  const k = esc(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return e.replace(new RegExp(k, "gi"), (m) => "<mark>" + m + "</mark>");
}

async function getJSON(url) {
  if (cache.has(url)) return cache.get(url);
  const p = fetch(url).then((r) => {
    if (!r.ok) throw new Error(url + " answered " + r.status);
    return r.json();
  });
  cache.set(url, p);
  try { return await p; } catch (e) { cache.delete(url); throw e; }
}
const loadIndex = async () => (INDEX = INDEX || (await getJSON("data/index.json")));
const loadElection = (id) => getJSON("data/elections/" + encodeURIComponent(id) + ".json");

function setNav(which) {
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("on", a.dataset.nav === which));
}

function chips(top, max = 4) {
  return '<div class="chips">' + (top || []).slice(0, max).map((p) =>
    '<span class="chip"><i style="background:' + color(p.party) + '"></i>' + esc(p.party) + " " +
    (p.won || 0) + (p.leading ? "+" + p.leading : "") + (p.vote_share != null ? " · " + p.vote_share.toFixed(1) + "%" : "") +
    "</span>").join("") + "</div>";
}

// ---------- election list ----------
async function viewList() {
  setNav("list");
  const idx = await loadIndex();
  const states = [...new Set(idx.elections.map((e) => e.state).filter(Boolean))].sort();
  const decades = [...new Set(idx.elections.map((e) => Math.floor(e.year / 10) * 10))].sort((a, b) => b - a);
  $app.innerHTML =
    "<h1>Election results</h1>" +
    '<p class="muted">' + idx.counts.lok_sabha + " Lok Sabha and " + idx.counts.assembly +
    " state assembly elections, every constituency and candidate. " +
    (idx.counts.local ? idx.counts.local + " local body elections. " : "Local body elections are not added yet. ") + "</p>" +
    '<div class="controls">' +
    '<input type="search" id="q" placeholder="Search a state, year or election, e.g. Kerala 2026">' +
    '<select id="type"><option value="">All types</option><option value="lok_sabha">Lok Sabha</option><option value="assembly">Assembly</option><option value="local">Local body</option></select>' +
    '<select id="state"><option value="">All states</option>' + states.map((s) => "<option>" + esc(s) + "</option>").join("") + "</select>" +
    '<select id="decade"><option value="">All years</option>' + decades.map((d) => '<option value="' + d + '">' + d + "s</option>").join("") + "</select>" +
    "</div>" +
    '<p class="small muted">To find a seat or candidate, open an election and search inside it.</p>' +
    '<div id="list"></div>';
  for (const k of ["q", "type", "state", "decade"]) {
    const el = document.getElementById(k);
    el.value = listState[k];
    el.addEventListener("input", () => { listState[k] = el.value; draw(); });
  }
  let shown = 60;
  function draw() {
    const words = listState.q.toLowerCase().split(/\s+/).filter(Boolean);
    const rows = idx.elections.filter((e) => {
      if (listState.type && e.type !== listState.type) return false;
      if (listState.state && e.state !== listState.state && !(e.type === "lok_sabha")) return false;
      if (listState.decade && Math.floor(e.year / 10) * 10 !== +listState.decade) return false;
      const hay = (e.title + " " + (e.state || "") + " " + e.year + " " + TYPE[e.type] + " " + e.top.map((p) => p.party).join(" ")).toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    document.getElementById("list").innerHTML = rows.length
      ? '<div class="grid">' + rows.slice(0, shown).map((e) =>
          '<a class="card" href="#/e/' + encodeURIComponent(e.id) + (listState.state && e.type === "lok_sabha" ? "?s=" + encodeURIComponent(listState.state) : "") + '">' +
          '<div class="t">' + esc(e.title) + (e.status !== "final" ? '<span class="badge counting">counting</span>' : "") + "</div>" +
          '<div class="meta">' + fmt(e.seats) + " seats" + (e.turnout ? " · turnout " + e.turnout.toFixed(1) + "%" : "") + "</div>" +
          chips(e.top) + "</a>").join("") + "</div>" +
        (rows.length > shown ? '<div class="more"><button id="more">Show ' + Math.min(60, rows.length - shown) + " more of " + (rows.length - shown) + "</button></div>" : "")
      : '<p class="muted">No election matches.</p>';
    const more = document.getElementById("more");
    if (more) more.onclick = () => { shown += 60; draw(); };
  }
  draw();
}

// ---------- one election ----------
function partyTable(summary, parties, limit) {
  const rows = summary.parties;
  const counting = rows.some((p) => p.leading);
  const max = Math.max(...rows.map((p) => p.vote_share || 0), 1);
  const body = rows.slice(0, limit).map((p) =>
    "<tr><td><b>" + esc(p.party) + '</b> <span class="small muted hide-sm">' + esc(parties[p.party] && parties[p.party] !== p.party ? parties[p.party] : "") + "</span></td>" +
    '<td class="n">' + p.won + "</td>" + (counting ? '<td class="n">' + (p.leading || 0) + "</td>" : "") +
    '<td class="n hide-sm">' + p.contested + '</td><td class="n">' + fmt(p.votes) + '</td><td class="n">' + pct(p.vote_share) + "</td>" +
    '<td class="barcell hide-sm"><div class="bar" style="width:' + (100 * (p.vote_share || 0) / max) + "%;background:" + color(p.party) + '"></div></td></tr>').join("");
  return '<div class="tablewrap"><table><thead><tr><th>Party</th><th class="n">Won</th>' + (counting ? '<th class="n">Leading</th>' : "") +
    '<th class="n hide-sm">Contested</th><th class="n">Votes</th><th class="n">Vote share</th><th class="hide-sm"></th></tr></thead><tbody>' + body + "</tbody></table></div>";
}

function seatBar(summary) {
  const total = summary.seats || 1;
  return '<div class="seatbar" title="Seats by party">' + summary.parties.filter((p) => p.won || p.leading).map((p) =>
    '<span title="' + esc(p.party + ": " + p.won + (p.leading ? " won, " + p.leading + " leading" : "")) + '" style="width:' +
    (100 * (p.won + (p.leading || 0)) / total) + "%;background:" + color(p.party) + '"></span>').join("") + "</div>";
}

function winnerOf(con) {
  const real = con.candidates.filter((c) => c[1] !== "NOTA");
  const w = real.find((c) => c[4]) || (String(con.status || "").startsWith("counting") ? real[0] : null);
  const others = real.filter((c) => c !== w);
  const margin = w && others.length && w[2] != null && others[0][2] != null ? w[2] - others[0][2] : null;
  return { w, ru: others[0], margin, lead: w && !w[4] };
}

async function viewElection(id, params) {
  setNav("list");
  $app.innerHTML = '<p class="muted">Loading ' + esc(id) + "…</p>";
  const el = await loadElection(id);
  const isLS = el.type === "lok_sabha";
  let st = isLS && params.get("s") && el.by_state[params.get("s")] ? params.get("s") : "";
  let q = params.get("q") || "";
  let partyLimit = 15;
  let shown = 100;
  const realCount = (cs) => cs.reduce((n, c) => n + c.candidates.filter((k) => k[1] !== "NOTA").length, 0);
  const cands = realCount(el.constituencies);

  $app.innerHTML =
    '<p class="small"><a href="#/">← All elections</a></p>' +
    "<h1>" + esc(el.title) + (el.status !== "final" ? '<span class="badge counting">counting</span>' : "") + "</h1>" +
    '<p class="small muted">' + (el.status !== "final" ? "Live figures, last read " + esc((el.updated || "").replace("T", " ").replace("Z", " UTC")) + ". " : "") +
    "Source: " + (el.source && el.source.url ? '<a href="' + esc(el.source.url) + '">' + esc(el.source.name) + "</a>" : esc(el.source && el.source.name)) + "</p>" +
    (el.source && el.source.note ? '<div class="note">' + esc(el.source.note) + "</div>" : "") +
    (isLS ? '<div class="controls"><select id="st"><option value="">All of India</option>' +
      Object.keys(el.by_state).map((s) => "<option" + (s === st ? " selected" : "") + ">" + esc(s) + "</option>").join("") + "</select></div>" : "") +
    '<div id="summary"></div>' +
    "<h2>Constituencies</h2>" +
    '<div class="controls"><input type="search" id="cq" placeholder="Search a seat, candidate or party"></div>' +
    '<div id="cons"></div>';

  const cq = document.getElementById("cq");
  cq.value = q;
  cq.addEventListener("input", () => { q = cq.value; shown = 100; drawCons(); });
  if (isLS) document.getElementById("st").addEventListener("input", (e) => {
    st = e.target.value; partyLimit = 15; shown = 100;
    history.replaceState(null, "", "#/e/" + encodeURIComponent(id) + (st ? "?s=" + encodeURIComponent(st) : ""));
    drawSummary(); drawCons();
  });

  function drawSummary() {
    const s = st ? el.by_state[st] : el.summary;
    const seatsCands = st ? realCount(el.constituencies.filter((c) => c.state === st)) : cands;
    document.getElementById("summary").innerHTML =
      '<div class="stats">' +
      "<div><b>" + fmt(s.seats) + "</b><span>seats</span></div>" +
      "<div><b>" + (s.turnout ? s.turnout.toFixed(2) + "%" : "–") + "</b><span>turnout</span></div>" +
      "<div><b>" + fmt(s.valid_votes) + "</b><span>valid votes</span></div>" +
      "<div><b>" + fmt(seatsCands) + "</b><span>candidates</span></div>" +
      (s.nota_votes ? "<div><b>" + fmt(s.nota_votes) + "</b><span>NOTA votes</span></div>" : "") +
      "</div>" + seatBar(s) +
      "<h2>Parties" + (st ? " in " + esc(st) : "") + "</h2>" + partyTable(s, el.parties || {}, partyLimit) +
      (s.parties.length > partyLimit ? '<div class="more"><button id="allp">Show all ' + s.parties.length + " parties</button></div>" : "");
    const b = document.getElementById("allp");
    if (b) b.onclick = () => { partyLimit = 1e9; drawSummary(); };
  }

  function drawCons() {
    const ql = q.trim().toLowerCase();
    const rows = el.constituencies.filter((c) => {
      if (st && c.state !== st) return false;
      if (!ql) return true;
      const hay = (c.no + " " + c.name + " " + c.state + " " + c.candidates.map((k) => k[0] + " " + k[1]).join(" ")).toLowerCase();
      return ql.split(/\s+/).every((w) => hay.includes(w));
    });
    const body = rows.slice(0, shown).map((c) => {
      const { w, ru, margin, lead } = winnerOf(c);
      const matchCand = ql && !c.name.toLowerCase().includes(ql) ? c.candidates.find((k) => k[0].toLowerCase().includes(ql)) : null;
      return '<tr><td class="n">' + c.no + '</td><td><a href="#/e/' + encodeURIComponent(id) + "/c/" + encodeURIComponent(c.state) + "/" + c.no + "/" + encodeURIComponent(c.name) + '">' + hl(c.name, ql) + "</a>" +
        (c.reserved && c.reserved !== "GEN" ? ' <span class="small muted">(' + esc(c.reserved) + ")</span>" : "") +
        (isLS && !st ? '<div class="small muted">' + esc(c.state) + "</div>" : "") +
        (matchCand ? '<div class="small">' + hl(matchCand[0], ql) + " (" + esc(matchCand[1]) + ")</div>" : "") + "</td>" +
        "<td>" + (w ? hl(w[0], ql) + (lead ? ' <span class="small muted">leading</span>' : "") : '<span class="muted">' + esc(c.status || "–") + "</span>") + "</td>" +
        '<td><span class="chip"><i style="background:' + (w ? color(w[1]) : "#999") + '"></i>' + esc(w ? w[1] : "") + "</span></td>" +
        '<td class="n">' + (w ? pct(w[3]) : "–") + '</td><td class="n hide-sm">' + (margin != null ? fmt(margin) : c.status === "uncontested" ? "unopposed" : "–") + "</td>" +
        '<td class="n hide-sm">' + (c.turnout != null ? c.turnout.toFixed(1) + "%" : "–") + "</td></tr>";
    }).join("");
    document.getElementById("cons").innerHTML = rows.length
      ? '<div class="tablewrap"><table><thead><tr><th class="n">No.</th><th>Seat</th><th>Winner</th><th>Party</th><th class="n">Vote share</th><th class="n hide-sm">Margin</th><th class="n hide-sm">Turnout</th></tr></thead><tbody>' + body + "</tbody></table></div>" +
        (rows.length > shown ? '<div class="more"><button id="morec">Show ' + Math.min(100, rows.length - shown) + " more of " + (rows.length - shown) + "</button></div>" : "")
      : '<p class="muted">No seat matches.</p>';
    const m = document.getElementById("morec");
    if (m) m.onclick = () => { shown += 100; drawCons(); };
  }
  drawSummary();
  drawCons();
}

// ---------- one constituency ----------
async function viewSeat(id, state, no, name) {
  setNav("list");
  const el = await loadElection(id);
  const con = el.constituencies.find((c) => c.state === state && c.no === no && (!name || c.name === name)) ||
    el.constituencies.find((c) => c.state === state && c.no === no);
  if (!con) { $app.innerHTML = '<p>Seat not found. <a href="#/e/' + encodeURIComponent(id) + '">Back to ' + esc(el.title) + "</a></p>"; return; }
  const { w, margin } = winnerOf(con);
  const max = Math.max(...con.candidates.map((c) => c[3] || 0), 1);
  const parties = el.parties || {};
  $app.innerHTML =
    '<p class="small"><a href="#/e/' + encodeURIComponent(id) + (el.type === "lok_sabha" ? "?s=" + encodeURIComponent(state) : "") + '">← ' + esc(el.title) + "</a></p>" +
    "<h1>" + esc(con.name) + "</h1>" +
    '<p class="muted">' + (el.type === "lok_sabha" ? "Lok Sabha seat " : "Assembly seat ") + con.no + ", " + esc(con.state) +
    (con.reserved && con.reserved !== "GEN" ? " · reserved " + esc(con.reserved) : "") + (con.poll_year ? " · polled in " + con.poll_year : "") +
    (con.status && con.status !== "declared" ? " · " + esc(con.status) : "") + "</p>" +
    '<div class="stats">' +
    "<div><b>" + fmt(con.electors) + "</b><span>electors</span></div>" +
    "<div><b>" + fmt(con.voters) + "</b><span>voted</span></div>" +
    "<div><b>" + (con.turnout != null ? con.turnout.toFixed(2) + "%" : "–") + "</b><span>turnout</span></div>" +
    "<div><b>" + (margin != null ? fmt(margin) : "–") + "</b><span>winning margin</span></div></div>" +
    '<div class="tablewrap"><table><thead><tr><th>Candidate</th><th>Party</th><th class="n">Votes</th><th class="n">Share</th><th class="hide-sm"></th></tr></thead><tbody>' +
    con.candidates.map((c) => '<tr class="' + (c[4] ? "won" : "") + '"><td>' + esc(c[0]) + (c[4] ? " ✓" : "") + "</td><td>" + esc(c[1]) +
      (parties[c[1]] && parties[c[1]] !== c[1] ? '<div class="small muted hide-sm">' + esc(parties[c[1]]) + "</div>" : "") + "</td>" +
      '<td class="n">' + fmt(c[2]) + '</td><td class="n">' + (c[1] === "NOTA" ? "–" : pct(c[3])) + "</td>" +
      '<td class="barcell hide-sm"><div class="bar" style="width:' + (100 * (c[3] || 0) / max) + "%;background:" + color(c[1]) + '"></div></td></tr>').join("") +
    "</tbody></table></div>" +
    (con.source_url ? '<p class="small muted">Read from <a href="' + esc(con.source_url) + '">ECI\'s page for this seat</a>.</p>' : "") +
    '<h2>This seat in other elections</h2><div id="hist"><button id="loadhist">Show past results for ' + esc(con.name) + "</button></div>";
  document.getElementById("loadhist").onclick = () => seatHistory(el, con);
}

async function seatHistory(el, con) {
  const box = document.getElementById("hist");
  box.innerHTML = '<p class="muted">Loading past elections…</p>';
  const idx = await loadIndex();
  const others = idx.elections.filter((e) => e.type === el.type && (el.type === "lok_sabha" || e.state === el.state));
  const key = norm(con.name);
  const rows = [];
  for (const e of others) {
    const full = await loadElection(e.id);
    const m = full.constituencies.find((c) => c.state === con.state && norm(c.name) === key);
    if (m) rows.push({ e, c: m, ...winnerOf(m) });
  }
  rows.sort((a, b) => b.e.year - a.e.year);
  box.innerHTML = rows.length
    ? '<p class="small muted">Matched by seat name within ' + esc(con.state) + ". Boundaries were redrawn in 1976 and 2008, so a seat with the same name may not cover the same area.</p>" +
      '<div class="tablewrap"><table><thead><tr><th>Year</th><th>Winner</th><th>Party</th><th class="n">Share</th><th class="hide-sm">Runner-up</th><th class="n hide-sm">Margin</th></tr></thead><tbody>' +
      rows.map((r) => '<tr><td><a href="#/e/' + encodeURIComponent(r.e.id) + "/c/" + encodeURIComponent(r.c.state) + "/" + r.c.no + "/" + encodeURIComponent(r.c.name) + '">' + r.e.year + "</a></td>" +
        "<td>" + esc(r.w ? r.w[0] : "–") + '</td><td><span class="chip"><i style="background:' + (r.w ? color(r.w[1]) : "#999") + '"></i>' + esc(r.w ? r.w[1] : "") + "</span></td>" +
        '<td class="n">' + (r.w ? pct(r.w[3]) : "–") + '</td><td class="hide-sm">' + esc(r.ru ? r.ru[0] + " (" + r.ru[1] + ")" : "–") + '</td><td class="n hide-sm">' + fmt(r.margin) + "</td></tr>").join("") +
      "</tbody></table></div>"
    : '<p class="muted">No other election has a seat with this name.</p>';
}

// ---------- upcoming ----------
async function viewUpcoming() {
  setNav("upcoming");
  const up = await getJSON("data/upcoming.json");
  const rows = up.elections.slice().sort((a, b) => a.sort.localeCompare(b.sort));
  $app.innerHTML = "<h1>Upcoming and pending polls</h1><p class=\"small muted\">" + esc(up.note) + "</p>" +
    '<div class="tablewrap"><table><thead><tr><th>When</th><th>Election</th><th class="hide-sm">Type</th><th>Notes</th></tr></thead><tbody>' +
    rows.map((r) => "<tr><td>" + esc(String(r.date).split("|")[0]) + "</td><td><b>" + esc(r.title) + '</b><div class="small muted">' + esc(r.state) + " · " + esc(r.status) + '</div></td><td class="hide-sm">' + esc(r.type) + '</td><td class="small">' + esc(r.note) + "</td></tr>").join("") +
    "</tbody></table></div>";
}

async function viewAbout() {
  setNav("about");
  const idx = await loadIndex();
  $app.innerHTML = "<h1>About the data</h1>" +
    "<p>Past results (Lok Sabha 1951 to 2024 and state assemblies 1951 to 2026) come from the Election Commission of India's statistical reports, " +
    'restructured in the open dataset <a href="https://github.com/sameerumralkar/india-lok-sabha-results">sameerumralkar/india-lok-sabha-results</a> (MIT licence). ' +
    "New results are read from ECI's counting-day pages at results.eci.gov.in by a scheduled scraper.</p>" +
    "<p><b>Vote share</b> is each party's votes over valid votes as ECI defines them, which leaves out NOTA. Newspapers often include NOTA in the base, so their figures run slightly lower.</p>" +
    "<p><b>Counting-day figures</b> are what Returning Officers enter while counting. ECI's final figures come later in Form-20 and its statistical report.</p>" +
    "<p><b>Not covered yet:</b> local body elections (panchayats and municipalities), and seven assembly elections whose ECI reports are scanned images: Arunachal Pradesh 2014, Bihar 2005, Gujarat 2007 and 2012, Haryana 2005, Himachal Pradesh 2007 and Jharkhand 2005.</p>" +
    '<p class="small muted">Data last rebuilt ' + esc(idx.generated.replace("T", " ").replace("Z", " UTC")) + ".</p>";
}

// ---------- router ----------
async function route() {
  const hash = location.hash.replace(/^#/, "") || "/";
  const [path, qs] = hash.split("?");
  const params = new URLSearchParams(qs || "");
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  try {
    if (parts[0] === "e" && parts[2] === "c") await viewSeat(parts[1], parts[3], +parts[4], parts[5]);
    else if (parts[0] === "e") await viewElection(parts[1], params);
    else if (parts[0] === "upcoming") await viewUpcoming();
    else if (parts[0] === "about") await viewAbout();
    else await viewList();
  } catch (e) {
    $app.innerHTML = '<p>Something went wrong loading this page: ' + esc(e.message) + '</p><p><a href="#/">Back to all elections</a></p>' +
      (location.protocol === "file:" ? '<p class="note">Browsers block data files on pages opened straight from disk. Run <code>python -m http.server -d site</code> and open http://localhost:8000.</p>' : "");
  }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();
