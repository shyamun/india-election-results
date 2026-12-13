"use strict";
// India Election Results: a static page that reads data/index.json,
// data/elections/<id>.json and data/reference/*.json. No build step, no libraries.

const $app = document.getElementById("app");
const cache = new Map();
let INDEX = null;
const listState = { q: "", type: "", state: "", decade: "" };

const COLORS = {
  BJP: "#f28c28", INC: "#1fa4e0", AAP: "#0a4d8c", AITC: "#20c997", CPM: "#d62728", "CPI(M)": "#d62728", CPI: "#b22222",
  SP: "#e2312d", BSP: "#2a3eb1", DMK: "#c8102e", ADMK: "#2e8b57", TDP: "#f2d500", YSRCP: "#1569c7",
  JD_U: "#2c7a3f", "JD(U)": "#2c7a3f", JDU: "#2c7a3f", RJD: "#0b6623", SHS: "#ff6f00", SS: "#ff6f00",
  NCP: "#00a0a0", BJD: "#3a8f3a", TRS: "#e754a2", BRS: "#e754a2", IUML: "#118c4f", JMM: "#2e7d32",
  INLD: "#1b5e20", JKN: "#c62828", JKNC: "#c62828", AGP: "#5c9ded", NPP: "#f7a10c", SKM: "#d81b60",
  IND: "#9e9e9e", JNP: "#6d4c41", JD: "#2e7d32", BLD: "#795548", CPI_M: "#d62728", NDPP: "#8e24aa",
  MNF: "#3949ab", ZPM: "#00897b", NPF: "#6a1b9a", AIMIM: "#136207", LJPRV: "#00838f", RLD: "#006400",
  TVK: "#8b1a1a", AINRC: "#b8860b",
  // Kerala fronts and the alliance view
  UDF: "#1fa4e0", LDF: "#d62728", NDA: "#f28c28", OTH: "#9e9e9e", INDIA: "#1fa4e0", Neither: "#7b61ff",
};
const palette = ["#7b61ff", "#00a3a3", "#c2185b", "#8d6e63", "#5e7d1a", "#ef6c00", "#455a64", "#ad1457"];
function color(p) {
  if (COLORS[p]) return COLORS[p];
  let h = 0; for (const ch of String(p)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
}
const NO_GOV = "#d9d6cf";
const GROUP_COLORS = ["#7b61ff", "#00a3a3", "#c2185b"];

// States whose territory was earlier part of, or called, another state in past results.
const FORMER = {
  Kerala: ["Travancore-Cochin"], "Tamil Nadu": ["Madras"], Karnataka: ["Mysore", "Coorg"],
  Maharashtra: ["Bombay"], Gujarat: ["Bombay", "Saurashtra", "Kutch"], Punjab: ["PEPSU"],
  "Madhya Pradesh": ["Madhya Bharat", "Bhopal", "Vindhya Pradesh"], Telangana: ["Hyderabad"],
  Rajasthan: ["Ajmer"], "Himachal Pradesh": ["Bilaspur"], Goa: ["Goa, Daman & Diu"],
  "Dadra & Nagar Haveli and Daman & Diu": ["Dadra & Nagar Haveli", "Daman & Diu"],
};

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => (n == null ? "–" : Number(n).toLocaleString("en-IN"));
const pct = (n) => (n == null ? "–" : Number(n).toFixed(2) + "%");
const norm = (s) => String(s || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");
const TYPE = { lok_sabha: "Lok Sabha", assembly: "Assembly", local: "Local body" };
const enc = encodeURIComponent;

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
const loadElection = (id) => getJSON("data/elections/" + enc(id) + ".json");
const loadGov = () => getJSON("data/reference/governments.json");
const loadMap = () => getJSON("data/reference/india-map.json");

function setNav(which) {
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("on", a.dataset.nav === which));
}

const dot = (p) => '<i style="background:' + color(p) + '"></i>';
const swatch = (c) => '<i class="sw" style="background:' + c + '"></i>';
function chips(top, max = 4) {
  return '<div class="chips">' + (top || []).slice(0, max).map((p) =>
    '<span class="chip">' + dot(p.party) + esc(p.party) + " " +
    (p.won || 0) + (p.leading ? "+" + p.leading : "") + (p.vote_share != null ? " · " + p.vote_share.toFixed(1) + "%" : "") +
    "</span>").join("") + "</div>";
}

function card(e, href) {
  const meta = e.type === "local"
    ? fmt(e.bodies) + " local bodies · " + fmt(e.seats) + " wards"
    : fmt(e.seats) + " seats" + (e.turnout ? " · turnout " + e.turnout.toFixed(1) + "%" : "");
  return '<a class="card" href="' + (href || "#/e/" + enc(e.id)) + '">' +
    '<div class="t">' + esc(e.title) + (e.status !== "final" ? '<span class="badge counting">counting</span>' : "") + "</div>" +
    '<div class="meta">' + meta + "</div>" + chips(e.top) + "</a>";
}

// ---------- home: map of who governs each state ----------
const homeState = { mode: "party" };

async function viewHome() {
  setNav("results");
  const [idx, gov, map] = await Promise.all([loadIndex(), loadGov(), loadMap()]);
  const ls = idx.elections.filter((e) => e.type === "lok_sabha").sort((a, b) => b.year - a.year);
  const local = idx.elections.filter((e) => e.type === "local").sort((a, b) => b.year - a.year);
  const asOf = new Date(gov.as_of + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

  $app.innerHTML =
    "<h1>Who governs each state</h1>" +
    '<p class="muted small">Each state is coloured by the party of its Chief Minister, as listed on ' + esc(asOf) + ". " +
    "Grey union territories have no elected legislature. Tap a state for its elections.</p>" +
    '<div class="tabs" id="mode"><button data-mode="party">By party</button><button data-mode="alliance">By alliance</button></div>' +
    '<div class="mapwrap"><div class="map" id="map"></div><div class="side"><div id="info" class="infobox"></div><div id="legend"></div></div></div>' +
    '<p class="small muted">Source: <a href="' + esc(gov.source.url) + '">' + esc(gov.source.name) + "</a>. Map: " +
    '<a href="' + esc(map.source.url) + '">' + esc(map.source.name) + "</a>, simplified. Party colours are this site's choice.</p>" +
    "<h2>Lok Sabha general elections</h2>" +
    (ls[0] ? '<div class="grid">' + card(ls[0]) + "</div>" : "") +
    '<p class="years">Earlier: ' + ls.slice(1).map((e) => '<a href="#/e/' + enc(e.id) + '">' + e.year + "</a>").join(" · ") + "</p>" +
    "<h2>Local body elections</h2>" +
    '<p class="small muted">Covered so far: Kerala (panchayats, municipalities and corporations, 2015, 2020 and 2025). Other states are not added yet; see About the data.</p>' +
    '<div class="grid">' + local.map((e) => card(e)).join("") + "</div>" +
    '<p class="more"><a href="#/all">Browse all ' + idx.elections.length + " elections</a></p>";

  document.getElementById("map").innerHTML =
    '<svg viewBox="' + esc(map.viewBox) + '" role="img" aria-label="Map of India by governing party">' +
    map.states.map((s) => '<path tabindex="0" data-name="' + esc(s.name) + '" d="' + s.d + '"><title>' + esc(s.name) + "</title></path>").join("") +
    "</svg>";

  const keyOf = (name) => {
    const g = gov.states[name];
    if (!g || !g.party) return null;
    return homeState.mode === "party" ? g.party : (g.alliance || "Neither");
  };
  function info(name) {
    const g = gov.states[name];
    document.getElementById("info").innerHTML = !name ? '<span class="muted small">Hover over or tap a state.</span>'
      : "<b>" + esc(name) + "</b><br>" + (g && g.party
        ? '<span class="chip">' + dot(g.party) + esc(g.party) + "</span> " + (g.alliance ? '<span class="small muted">' + esc(g.alliance) + "</span>" : "") +
          '<div class="small">Chief Minister ' + esc(g.cm) + (g.since ? ", since " + esc(g.since) : "") + "</div>"
        : '<div class="small muted">' + esc((g && g.note) || "No elected legislature.") + "</div>") +
        '<div class="small"><a href="#/s/' + enc(name) + '">Elections in ' + esc(name) + " →</a></div>";
  }
  function paint() {
    document.querySelectorAll("#mode button").forEach((b) => b.classList.toggle("on", b.dataset.mode === homeState.mode));
    document.querySelectorAll("#map path").forEach((p) => {
      const k = keyOf(p.dataset.name);
      p.style.fill = k ? color(k) : NO_GOV;
    });
    const groups = {};
    for (const s of map.states) {
      const k = keyOf(s.name) || "No legislature";
      (groups[k] = groups[k] || []).push(s.name);
    }
    const order = Object.keys(groups).sort((a, b) => (a === "No legislature") - (b === "No legislature") || groups[b].length - groups[a].length || a.localeCompare(b));
    document.getElementById("legend").innerHTML = '<div class="legend">' + order.map((k) =>
      '<div class="lg"><span class="chip">' + (k === "No legislature" ? '<i style="background:' + NO_GOV + '"></i>' : dot(k)) + esc(k) + " " + groups[k].length + "</span> " +
      '<span class="small">' + groups[k].sort().map((n) => '<a href="#/s/' + enc(n) + '">' + esc(n) + "</a>").join(", ") + "</span></div>").join("") + "</div>";
  }
  document.querySelectorAll("#mode button").forEach((b) => (b.onclick = () => { homeState.mode = b.dataset.mode; paint(); }));
  document.querySelectorAll("#map path").forEach((p) => {
    p.addEventListener("mouseenter", () => info(p.dataset.name));
    p.addEventListener("focus", () => info(p.dataset.name));
    p.addEventListener("click", () => { location.hash = "#/s/" + enc(p.dataset.name); });
    p.addEventListener("keydown", (e) => { if (e.key === "Enter") location.hash = "#/s/" + enc(p.dataset.name); });
  });
  info("");
  paint();
}

// ---------- one state ----------
async function viewState(name) {
  setNav("results");
  const [idx, gov] = await Promise.all([loadIndex(), loadGov()]);
  const names = [name].concat(FORMER[name] || []);
  const g = gov.states[name];
  const assembly = idx.elections.filter((e) => e.type === "assembly" && names.includes(e.state)).sort((a, b) => b.year - a.year);
  const local = idx.elections.filter((e) => e.type === "local" && e.state === name).sort((a, b) => b.year - a.year);
  const ls = idx.elections.filter((e) => e.type === "lok_sabha").sort((a, b) => b.year - a.year);
  $app.innerHTML =
    '<p class="small"><a href="#/">← Map</a></p><h1>' + esc(name) + "</h1>" +
    (g && g.party ? '<p>Governed by <span class="chip">' + dot(g.party) + esc(g.party) + "</span> " + (g.alliance ? '<span class="small muted">(' + esc(g.alliance) + ")</span> " : "") +
      "· Chief Minister " + esc(g.cm) + (g.since ? " since " + esc(g.since) : "") + "</p>"
      : '<p class="muted">' + esc((g && g.note) || "No elected legislature.") + "</p>") +
    '<p><a class="button" href="#/compare?s=' + enc(name) + '">Compare elections in ' + esc(name) + "</a> " +
    '<a class="button" href="#/alliance?e=' + enc(ls[0] ? ls[0].id : "") + "&s=" + enc(name) + '">Try an alliance</a></p>' +
    "<h2>Assembly elections</h2>" +
    (assembly.length ? '<div class="grid">' + assembly.map((e) => card(e)).join("") + "</div>" : '<p class="muted">No assembly elections in the data.</p>') +
    (FORMER[name] && assembly.some((e) => e.state !== name) ? '<p class="small muted">Includes elections held as ' + esc(FORMER[name].join(", ")) + ", which covered part or all of today's state.</p>" : "") +
    "<h2>Lok Sabha results in " + esc(name) + "</h2>" +
    '<p class="small muted">Each link opens that general election with ' + esc(name) + "'s seats selected; the national result is one click away.</p>" +
    '<p class="years">' + ls.map((e) => '<a href="#/e/' + enc(e.id) + "?s=" + enc(name) + '">' + e.year + "</a>").join(" · ") + "</p>" +
    "<h2>Local body elections</h2>" +
    (local.length ? '<div class="grid">' + local.map((e) => card(e)).join("") + "</div>" : '<p class="muted">Not added for ' + esc(name) + " yet.</p>");
}

// ---------- all elections list ----------
async function viewList() {
  setNav("results");
  const idx = await loadIndex();
  const states = [...new Set(idx.elections.map((e) => e.state).filter(Boolean))].sort();
  const decades = [...new Set(idx.elections.map((e) => Math.floor(e.year / 10) * 10))].sort((a, b) => b - a);
  $app.innerHTML =
    '<p class="small"><a href="#/">← Map</a></p><h1>All elections</h1>' +
    '<p class="muted">' + idx.counts.lok_sabha + " Lok Sabha, " + idx.counts.assembly + " state assembly and " + idx.counts.local + " local body elections.</p>" +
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
          card(e, "#/e/" + enc(e.id) + (listState.state && e.type === "lok_sabha" ? "?s=" + enc(listState.state) : ""))).join("") + "</div>" +
        (rows.length > shown ? '<div class="more"><button id="more">Show ' + Math.min(60, rows.length - shown) + " more of " + (rows.length - shown) + "</button></div>" : "")
      : '<p class="muted">No election matches.</p>';
    const more = document.getElementById("more");
    if (more) more.onclick = () => { shown += 60; draw(); };
  }
  draw();
}

// ---------- shared pieces for an election ----------
function partyTable(summary, parties, limit) {
  const rows = summary.parties;
  const counting = rows.some((p) => p.leading);
  const max = Math.max(...rows.map((p) => p.vote_share || 0), 1);
  const body = rows.slice(0, limit).map((p) =>
    "<tr><td><b>" + esc(p.party) + '</b> <span class="small muted hide-sm">' + esc(parties[p.party] && parties[p.party] !== p.party ? parties[p.party] : "") + "</span></td>" +
    '<td class="n">' + p.won + "</td>" + (counting ? '<td class="n">' + (p.leading || 0) + "</td>" : "") +
    '<td class="n hide-sm">' + fmt(p.contested) + '</td><td class="n">' + fmt(p.votes) + '</td><td class="n">' + pct(p.vote_share) + "</td>" +
    '<td class="barcell hide-sm"><div class="bar" style="width:' + (100 * (p.vote_share || 0) / max) + "%;background:" + color(p.party) + '"></div></td></tr>').join("");
  return '<div class="tablewrap"><table><thead><tr><th>Party</th><th class="n">Won</th>' + (counting ? '<th class="n">Leading</th>' : "") +
    '<th class="n hide-sm">Contested</th><th class="n">Votes</th><th class="n">Vote share</th><th class="hide-sm"></th></tr></thead><tbody>' + body + "</tbody></table></div>";
}

function seatBar(parties, total) {
  total = total || 1;
  return '<div class="seatbar" title="Seats by party">' + parties.filter((p) => p.won || p.leading).map((p) =>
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

const realCount = (cs) => cs.reduce((n, c) => n + c.candidates.filter((k) => k[1] !== "NOTA").length, 0);

// State-wise breakdown of a Lok Sabha election.
function stateTable(el, id, top = 3) {
  const rows = Object.entries(el.by_state).sort((a, b) => b[1].seats - a[1].seats || a[0].localeCompare(b[0]));
  return '<div class="tablewrap"><table><thead><tr><th>State</th><th class="n">Seats</th><th>Seats won</th><th class="hide-sm">Largest vote share</th><th class="n hide-sm">Turnout</th></tr></thead><tbody>' +
    rows.map(([st, s]) => {
      const won = s.parties.filter((p) => p.won || p.leading);
      const byShare = s.parties.slice().sort((a, b) => (b.vote_share || 0) - (a.vote_share || 0))[0];
      return '<tr><td><a href="#/e/' + enc(id) + "?s=" + enc(st) + '">' + esc(st) + '</a></td><td class="n">' + s.seats + "</td><td>" +
        '<div class="chips">' + won.slice(0, top).map((p) => '<span class="chip">' + dot(p.party) + esc(p.party) + " " + (p.won + (p.leading || 0)) + "</span>").join("") +
        (won.length > top ? '<span class="chip">others ' + won.slice(top).reduce((n, p) => n + p.won + (p.leading || 0), 0) + "</span>" : "") + "</div></td>" +
        '<td class="hide-sm">' + (byShare ? esc(byShare.party) + " " + pct(byShare.vote_share) : "–") + '</td><td class="n hide-sm">' + (s.turnout ? s.turnout.toFixed(1) + "%" : "–") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
}

// ---------- one election ----------
async function viewElection(id, params) {
  setNav("results");
  $app.innerHTML = '<p class="muted">Loading ' + esc(id) + "…</p>";
  const el = await loadElection(id);
  if (el.type === "local") return viewLocal(el, params);
  const isLS = el.type === "lok_sabha";
  let st = isLS && params.get("s") && el.by_state[params.get("s")] ? params.get("s") : "";
  let wise = isLS && !st && params.get("view") === "states";
  let q = params.get("q") || "";
  let partyLimit = 15;
  let shown = 100;
  const cands = realCount(el.constituencies);
  const back = !isLS && el.state ? '<a href="#/s/' + enc(el.state) + '">← ' + esc(el.state) + "</a>" : '<a href="#/">← Map</a>';

  $app.innerHTML =
    '<p class="small">' + back + "</p>" +
    "<h1>" + esc(el.title) + (el.status !== "final" ? '<span class="badge counting">counting</span>' : "") + "</h1>" +
    '<p class="small muted">' + (el.status !== "final" ? "Live figures, last read " + esc((el.updated || "").replace("T", " ").replace("Z", " UTC")) + ". " : "") +
    "Source: " + (el.source && el.source.url ? '<a href="' + esc(el.source.url) + '">' + esc(el.source.name) + "</a>" : esc(el.source && el.source.name)) + "</p>" +
    (el.source && el.source.note ? '<div class="note">' + esc(el.source.note) + "</div>" : "") +
    (isLS ? '<div class="tabs" id="scope"><button data-s="">All of India</button><button data-s="*">State-wise</button>' +
      '<select id="st"><option value="">One state…</option>' + Object.keys(el.by_state).sort().map((s) => "<option" + (s === st ? " selected" : "") + ">" + esc(s) + "</option>").join("") + "</select></div>" : "") +
    '<p class="small" id="links"></p>' +
    '<div id="summary"></div>' +
    '<div id="conswrap"><h2>Constituencies</h2>' +
    '<div class="controls"><input type="search" id="cq" placeholder="Search a seat, candidate or party"></div>' +
    '<div id="cons"></div></div>';

  const cq = document.getElementById("cq");
  cq.value = q;
  cq.addEventListener("input", () => { q = cq.value; shown = 100; drawCons(); });
  if (isLS) {
    const go = () => {
      history.replaceState(null, "", "#/e/" + enc(id) + (st ? "?s=" + enc(st) : wise ? "?view=states" : ""));
      partyLimit = 15; shown = 100; drawSummary(); drawCons();
    };
    document.getElementById("st").addEventListener("input", (e) => { st = e.target.value; wise = false; go(); });
    document.querySelectorAll("#scope button").forEach((b) => (b.onclick = () => {
      st = ""; wise = b.dataset.s === "*"; document.getElementById("st").value = ""; go();
    }));
  }

  function drawSummary() {
    if (isLS) document.querySelectorAll("#scope button").forEach((b) => b.classList.toggle("on", !st && (b.dataset.s === "*") === wise));
    const cmpState = st || el.state || "";
    document.getElementById("links").innerHTML =
      (cmpState ? '<a href="#/compare?s=' + enc(cmpState) + "&e=" + enc(isLS ? id + "@" + cmpState : id) + '">Compare with another election in ' + esc(cmpState) + "</a> · " : "") +
      '<a href="#/alliance?e=' + enc(id) + (st ? "&s=" + enc(st) : "") + '">Try an alliance on this result</a>';
    const s = st ? el.by_state[st] : el.summary;
    const seatsCands = st ? realCount(el.constituencies.filter((c) => c.state === st)) : cands;
    let html = '<div class="stats">' +
      "<div><b>" + fmt(s.seats) + "</b><span>seats" + (st ? " in " + esc(st) : "") + "</span></div>" +
      "<div><b>" + (s.turnout ? s.turnout.toFixed(2) + "%" : "–") + "</b><span>turnout</span></div>" +
      "<div><b>" + fmt(s.valid_votes) + "</b><span>valid votes</span></div>" +
      "<div><b>" + fmt(seatsCands) + "</b><span>candidates</span></div>" +
      (s.nota_votes ? "<div><b>" + fmt(s.nota_votes) + "</b><span>NOTA votes</span></div>" : "") +
      "</div>" + seatBar(s.parties, s.seats);
    if (wise) {
      html += "<h2>Result by state</h2>" + stateTable(el, id, 5);
    } else {
      html += "<h2>Parties" + (st ? " in " + esc(st) : isLS ? ", all of India" : "") + "</h2>" + partyTable(s, el.parties || {}, partyLimit) +
        (s.parties.length > partyLimit ? '<div class="more"><button id="allp">Show all ' + s.parties.length + " parties</button></div>" : "");
      if (isLS && !st) html += '<h2>Result by state</h2><p class="small muted">Tap a state to see its seats and parties.</p>' + stateTable(el, id);
      if (isLS && st) html += '<p class="small"><a href="#/e/' + enc(id) + '">See the all-India result</a> · <a href="#/s/' + enc(st) + '">Other elections in ' + esc(st) + "</a></p>";
    }
    document.getElementById("summary").innerHTML = html;
    document.getElementById("conswrap").style.display = wise ? "none" : "";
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
      const { w, margin, lead } = winnerOf(c);
      const matchCand = ql && !c.name.toLowerCase().includes(ql) ? c.candidates.find((k) => k[0].toLowerCase().includes(ql)) : null;
      return '<tr><td class="n">' + c.no + '</td><td><a href="#/e/' + enc(id) + "/c/" + enc(c.state) + "/" + c.no + "/" + enc(c.name) + '">' + hl(c.name, ql) + "</a>" +
        (c.reserved && c.reserved !== "GEN" ? ' <span class="small muted">(' + esc(c.reserved) + ")</span>" : "") +
        (isLS && !st ? '<div class="small muted">' + esc(c.state) + "</div>" : "") +
        (matchCand ? '<div class="small">' + hl(matchCand[0], ql) + " (" + esc(matchCand[1]) + ")</div>" : "") + "</td>" +
        "<td>" + (w ? hl(w[0], ql) + (lead ? ' <span class="small muted">leading</span>' : "") : '<span class="muted">' + esc(c.status || "–") + "</span>") + "</td>" +
        '<td><span class="chip">' + (w ? dot(w[1]) : "") + esc(w ? w[1] : "") + "</span></td>" +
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

// ---------- local body election ----------
const KIND_ORDER = ["Corporation", "Municipality", "District Panchayat", "Block Panchayat", "Grama Panchayat"];

function viewLocal(el, params) {
  const fronts = el.summary.fronts.map((f) => f.party);
  const main = fronts.filter((f) => f !== "OTH");
  let kind = params.get("k") ?? "Corporation";
  let q = params.get("q") || "";
  let district = params.get("d") || "";
  let shown = 60;
  const districts = [...new Set(el.bodies.map((b) => b.district))].sort();
  const control = el.summary.control;
  $app.innerHTML =
    '<p class="small"><a href="#/s/' + enc(el.state) + '">← ' + esc(el.state) + "</a></p>" +
    "<h1>" + esc(el.title) + "</h1>" +
    '<p class="small muted">Source: <a href="' + esc(el.source.url) + '">' + esc(el.source.name) + "</a></p>" +
    '<div class="note">' + esc(el.source.note) + "</div>" +
    '<p class="small"><a href="#/compare?s=' + enc(el.state) + "&e=" + enc(el.id) + '">Compare with another election in ' + esc(el.state) + "</a></p>" +
    '<div class="stats"><div><b>' + fmt(el.summary.bodies) + "</b><span>local bodies</span></div><div><b>" + fmt(el.summary.seats) + "</b><span>wards</span></div></div>" +
    seatBar(el.summary.fronts, el.summary.seats) +
    "<h2>Wards won by front</h2>" +
    '<div class="tablewrap"><table><thead><tr><th>Front</th><th class="n">Wards won</th><th class="n">Share of wards</th></tr></thead><tbody>' +
    el.summary.fronts.map((f) => "<tr><td>" + swatch(color(f.party)) + "<b>" + esc(f.party) + '</b> <span class="small muted hide-sm">' + esc((el.fronts_info || {})[f.party] || "") + '</span></td><td class="n">' + fmt(f.won) +
      '</td><td class="n">' + pct(100 * f.won / el.summary.seats) + "</td></tr>").join("") + "</tbody></table></div>" +
    "<h2>Bodies each front controls</h2>" +
    '<div class="tablewrap"><table><thead><tr><th>Type</th>' + main.map((f) => '<th class="n">' + esc(f) + "</th>").join("") +
    '<th class="n">No majority</th><th class="n">Total</th></tr></thead><tbody>' +
    KIND_ORDER.filter((k) => control[k]).map((k) => "<tr><td>" + esc(k) + "</td>" + main.map((f) => '<td class="n">' + (control[k][f] || 0) + "</td>").join("") +
      '<td class="n">' + (control[k]["No majority"] || 0) + '</td><td class="n">' + Object.values(control[k]).reduce((a, b) => a + b, 0) + "</td></tr>").join("") +
    '</tbody></table></div><p class="small muted">A front controls a body here when it won more than half the wards. Who actually took the chair can differ, for example through post-poll support.</p>' +
    "<h2>Wards won by party</h2>" +
    '<div class="chips">' + el.summary.parties.slice(0, 16).map((p) => '<span class="chip">' + dot(p.party) + esc(p.party) + " " + fmt(p.won) + "</span>").join("") + "</div>" +
    "<h2>Local bodies</h2>" +
    '<div class="controls"><select id="kind">' + KIND_ORDER.map((k) => "<option" + (k === kind ? " selected" : "") + ">" + esc(k) + "</option>").join("") +
    '<option value=""' + (kind ? "" : " selected") + '>All types</option></select>' +
    '<select id="dist"><option value="">All districts</option>' + districts.map((d) => "<option" + (d === district ? " selected" : "") + ">" + esc(d) + "</option>").join("") + "</select>" +
    '<input type="search" id="bq" placeholder="Search a local body"></div><div id="bodies"></div>';
  const bq = document.getElementById("bq");
  bq.value = q;
  const upd = () => { shown = 60; drawBodies(); };
  bq.addEventListener("input", () => { q = bq.value; upd(); });
  document.getElementById("kind").addEventListener("input", (e) => { kind = e.target.value; upd(); });
  document.getElementById("dist").addEventListener("input", (e) => { district = e.target.value; upd(); });
  function drawBodies() {
    const ql = q.trim().toLowerCase();
    const rows = el.bodies.filter((b) => (!kind || b.kind === kind) && (!district || b.district === district) && (!ql || b.name.toLowerCase().includes(ql)));
    document.getElementById("bodies").innerHTML = rows.length
      ? '<div class="tablewrap"><table><thead><tr><th>Body</th><th class="hide-sm">District</th><th class="n">Wards</th>' + fronts.map((f) => '<th class="n">' + esc(f) + "</th>").join("") + "<th>Majority</th></tr></thead><tbody>" +
        rows.slice(0, shown).map((b) => '<tr><td><a href="#/e/' + enc(el.id) + "/b/" + enc(b.code) + '">' + hl(b.name, ql) + '</a><div class="small muted">' + esc(b.kind) + '</div></td><td class="hide-sm">' + esc(b.district) + '</td><td class="n">' + b.wards.length + "</td>" +
          fronts.map((f) => '<td class="n">' + (b.fronts[f] || 0) + "</td>").join("") +
          "<td>" + (b.majority ? '<span class="chip">' + dot(b.majority) + esc(b.majority) + "</span>" : '<span class="small muted">none</span>') + "</td></tr>").join("") +
        "</tbody></table></div>" + (rows.length > shown ? '<div class="more"><button id="moreb">Show ' + Math.min(60, rows.length - shown) + " more of " + (rows.length - shown) + "</button></div>" : "")
      : '<p class="muted">No local body matches.</p>';
    const m = document.getElementById("moreb");
    if (m) m.onclick = () => { shown += 60; drawBodies(); };
  }
  drawBodies();
}

async function viewBody(id, code) {
  setNav("results");
  const el = await loadElection(id);
  const b = (el.bodies || []).find((x) => x.code === code);
  if (!b) { $app.innerHTML = '<p>Local body not found. <a href="#/e/' + enc(id) + '">Back</a></p>'; return; }
  const fronts = el.summary.fronts.map((f) => f.party);
  $app.innerHTML =
    '<p class="small"><a href="#/e/' + enc(id) + "?k=" + enc(b.kind) + '">← ' + esc(el.title) + "</a></p>" +
    "<h1>" + esc(b.name) + '</h1><p class="muted">' + esc(b.kind) + ", " + esc(b.district) + " district · " + b.wards.length + " wards" +
    (b.majority ? " · " + esc(b.majority) + " has a majority" : " · no front has a majority") + "</p>" +
    seatBar(fronts.map((f) => ({ party: f, won: b.fronts[f] || 0 })), b.wards.length) +
    '<div class="chips">' + fronts.map((f) => '<span class="chip">' + dot(f) + esc(f) + " " + (b.fronts[f] || 0) + "</span>").join("") + "</div>" +
    "<h2>Ward winners</h2>" +
    '<div class="tablewrap"><table><thead><tr><th class="n">Ward</th><th>Name</th><th>Winner</th><th>Party</th><th>Front</th><th class="n">Votes</th></tr></thead><tbody>' +
    b.wards.map((w) => '<tr><td class="n">' + esc(w[0]) + "</td><td>" + esc(w[1]) + "</td><td>" + esc(w[2]) + "</td><td>" + esc(w[3]) + '</td><td><span class="chip">' + dot(w[4]) + esc(w[4]) + '</span></td><td class="n">' + fmt(w[5]) + "</td></tr>").join("") +
    "</tbody></table></div>" +
    '<p class="small muted">Winners\' names are in Malayalam as the State Election Commission published them. Votes are the winner\'s own votes.</p>';
}

// ---------- one constituency ----------
async function viewSeat(id, state, no, name) {
  setNav("results");
  const el = await loadElection(id);
  const con = el.constituencies.find((c) => c.state === state && c.no === no && (!name || c.name === name)) ||
    el.constituencies.find((c) => c.state === state && c.no === no);
  if (!con) { $app.innerHTML = '<p>Seat not found. <a href="#/e/' + enc(id) + '">Back to ' + esc(el.title) + "</a></p>"; return; }
  const { margin } = winnerOf(con);
  const max = Math.max(...con.candidates.map((c) => c[3] || 0), 1);
  const parties = el.parties || {};
  $app.innerHTML =
    '<p class="small"><a href="#/e/' + enc(id) + (el.type === "lok_sabha" ? "?s=" + enc(state) : "") + '">← ' + esc(el.title) + "</a></p>" +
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
      rows.map((r) => '<tr><td><a href="#/e/' + enc(r.e.id) + "/c/" + enc(r.c.state) + "/" + r.c.no + "/" + enc(r.c.name) + '">' + r.e.year + "</a></td>" +
        "<td>" + esc(r.w ? r.w[0] : "–") + '</td><td><span class="chip">' + (r.w ? dot(r.w[1]) : "") + esc(r.w ? r.w[1] : "") + "</span></td>" +
        '<td class="n">' + (r.w ? pct(r.w[3]) : "–") + '</td><td class="hide-sm">' + esc(r.ru ? r.ru[0] + " (" + r.ru[1] + ")" : "–") + '</td><td class="n hide-sm">' + fmt(r.margin) + "</td></tr>").join("") +
      "</tbody></table></div>"
    : '<p class="muted">No other election has a seat with this name.</p>';
}

// ---------- compare ----------
// A "view" is one election, or one state's part of a Lok Sabha election ("ls-2024@Kerala").
async function loadView(key) {
  const [id, st] = key.split("@");
  const el = await loadElection(id);
  if (el.type === "local") {
    return { key, el, title: el.title, kind: "local", seats: el.summary.seats, parties: el.summary.parties, fronts: el.summary.fronts,
      stats: [["Seats or wards", fmt(el.summary.seats)], ["Local bodies", fmt(el.summary.bodies)], ["Turnout", "–"], ["Valid votes", "–"]] };
  }
  const s = st ? el.by_state[st] : el.summary;
  if (!s) throw new Error(el.title + " has no results for " + st);
  const cons = st ? el.constituencies.filter((c) => c.state === st) : el.constituencies;
  return { key, el, title: el.type === "lok_sabha" && st ? el.title + ": " + st : el.title, kind: el.type, seats: s.seats, parties: s.parties, cons,
    stats: [["Seats or wards", fmt(s.seats)], ["Turnout", s.turnout ? s.turnout.toFixed(2) + "%" : "–"], ["Valid votes", fmt(s.valid_votes)], ["Candidates", fmt(realCount(cons))]] };
}

function compareOptions(idx, state) {
  if (!state) return [];
  const names = [state].concat(FORMER[state] || []);
  const out = [];
  for (const e of idx.elections.filter((x) => x.type === "assembly" && names.includes(x.state)).sort((a, b) => b.year - a.year))
    out.push({ key: e.id, label: e.title, group: "Assembly" });
  for (const e of idx.elections.filter((x) => x.type === "lok_sabha").sort((a, b) => b.year - a.year))
    out.push({ key: e.id + "@" + state, label: "Lok Sabha " + e.year + ", " + state + "'s seats", group: "Lok Sabha" });
  for (const e of idx.elections.filter((x) => x.type === "local" && x.state === state).sort((a, b) => b.year - a.year))
    out.push({ key: e.id, label: e.title, group: "Local body" });
  return out;
}
const GROUPS = ["Assembly", "Lok Sabha", "Local body"];
const defaultPicks = (o) => GROUPS.map((g) => (o.find((x) => x.group === g) || {}).key).filter(Boolean).slice(0, 3);

async function viewCompare(params) {
  setNav("compare");
  const [idx, gov] = await Promise.all([loadIndex(), loadGov()]);
  const states = Object.keys(gov.states).sort();
  let st = params.get("s") || "";
  let picks = (params.get("e") || "").split(",").filter(Boolean).slice(0, 3);
  if (!st && picks.length) {
    const first = idx.elections.find((e) => e.id === picks[0].split("@")[0]);
    st = picks[0].split("@")[1] || (first && first.state) || "";
  }
  if (st && picks.length < 2) {
    for (const k of defaultPicks(compareOptions(idx, st))) if (picks.length < 3 && !picks.includes(k)) picks.push(k);
  }
  $app.innerHTML =
    "<h1>Compare elections</h1>" +
    '<p class="muted">Pick a state, then two or three of its elections: assembly, its seats in a Lok Sabha election, or local body polls.</p>' +
    '<div class="controls"><select id="cs"><option value="">Pick a state…</option>' + states.map((s) => "<option" + (s === st ? " selected" : "") + ">" + esc(s) + "</option>").join("") + "</select>" +
    [0, 1, 2].map((i) => '<select class="pick" data-i="' + i + '"></select>').join("") + "</div>" +
    '<div id="cmp"></div>';
  const save = () => history.replaceState(null, "", "#/compare?s=" + enc(st) + (picks.length ? "&e=" + picks.map(enc).join(",") : ""));
  function fillPicks() {
    const o = compareOptions(idx, st);
    document.querySelectorAll(".pick").forEach((sel) => {
      const i = +sel.dataset.i;
      sel.style.display = st ? "" : "none";
      sel.innerHTML = '<option value="">' + (i < 2 ? "Pick election " + (i + 1) + "…" : "Optional third…") + "</option>" +
        GROUPS.filter((g) => o.some((x) => x.group === g)).map((g) => '<optgroup label="' + g + '">' + o.filter((x) => x.group === g).map((x) =>
          '<option value="' + esc(x.key) + '"' + (picks[i] === x.key ? " selected" : "") + ">" + esc(x.label) + "</option>").join("") + "</optgroup>").join("");
    });
  }
  document.getElementById("cs").addEventListener("input", (e) => {
    st = e.target.value; picks = defaultPicks(compareOptions(idx, st));
    save(); fillPicks(); draw();
  });
  document.querySelectorAll(".pick").forEach((sel) => sel.addEventListener("input", () => {
    picks = [...document.querySelectorAll(".pick")].map((s) => s.value).filter(Boolean);
    save(); draw();
  }));
  fillPicks();
  save();

  async function draw() {
    const box = document.getElementById("cmp");
    const chosen = [...new Set(picks)];
    if (chosen.length < 2) { box.innerHTML = '<p class="muted">' + (st ? "Pick at least two elections." : "Pick a state to start.") + "</p>"; return; }
    box.innerHTML = '<p class="muted">Loading…</p>';
    const views = await Promise.all(chosen.map(loadView));
    const head = (first) => "<tr><th>" + first + "</th>" + views.map((v) => '<th><a href="#/e/' + enc(v.el.id) + (v.key.includes("@") ? "?s=" + enc(v.key.split("@")[1]) : "") + '">' + esc(v.title) + "</a></th>").join("") + "</tr>";
    const statNames = [...new Set(views.flatMap((v) => v.stats.map((s) => s[0])))];
    let html = '<div class="tablewrap"><table class="cmp"><thead>' + head("") + "</thead><tbody>" +
      statNames.map((n) => "<tr><td>" + esc(n) + "</td>" + views.map((v) => '<td class="n">' + ((v.stats.find((s) => s[0] === n) || [])[1] || "–") + "</td>").join("") + "</tr>").join("") +
      "<tr><td>Seat split</td>" + views.map((v) => "<td>" + seatBar(v.kind === "local" ? v.fronts : v.parties, v.seats) + "</td>").join("") + "</tr>" +
      "</tbody></table></div>";
    // Party rows: every party that won a seat, or 3% of the vote, in any chosen election.
    const keep = new Map();
    for (const v of views) for (const p of v.parties) {
      const won = p.won + (p.leading || 0);
      if (won || (p.vote_share || 0) >= 3) keep.set(p.party, Math.max(keep.get(p.party) || 0, won / v.seats, (p.vote_share || 0) / 100));
    }
    const plist = [...keep.keys()].sort((a, b) => keep.get(b) - keep.get(a));
    html += "<h2>Parties side by side</h2>" +
      '<p class="small muted">Seats won, with their share of all seats, and vote share. Local body results have no vote share in the source.</p>' +
      '<div class="tablewrap"><table class="cmp"><thead>' + head("Party") + "</thead><tbody>" +
      plist.map((party) => "<tr><td>" + swatch(color(party)) + "<b>" + esc(party) + "</b></td>" + views.map((v) => {
        const p = v.parties.find((x) => x.party === party);
        if (!p) return '<td class="n muted">–</td>';
        const won = p.won + (p.leading || 0);
        return '<td class="n">' + won + ' <span class="small muted">(' + (100 * won / v.seats).toFixed(1) + "%)</span>" + (p.vote_share != null ? "<br>" + pct(p.vote_share) + ' <span class="small muted">votes</span>' : "") + "</td>";
      }).join("") + "</tr>").join("") + "</tbody></table></div>";
    const fronted = views.filter((v) => v.kind === "local");
    if (fronted.length) {
      html += '<h2>Fronts in local body polls</h2><div class="tablewrap"><table class="cmp"><thead><tr><th>Front</th>' + fronted.map((v) => "<th>" + esc(v.title) + "</th>").join("") + "</tr></thead><tbody>" +
        fronted[0].fronts.map((f) => "<tr><td>" + swatch(color(f.party)) + esc(f.party) + "</td>" + fronted.map((v) => {
          const x = v.fronts.find((y) => y.party === f.party) || { won: 0 };
          return '<td class="n">' + fmt(x.won) + ' <span class="small muted">(' + (100 * x.won / v.seats).toFixed(1) + "%)</span></td>";
        }).join("") + "</tr>").join("") + "</tbody></table></div>";
    }
    // Seat by seat, for elections of the same kind (assembly with assembly, Lok Sabha with Lok Sabha).
    const seatLists = [];
    for (const type of ["assembly", "lok_sabha"]) {
      const same = views.filter((v) => v.kind === type);
      if (same.length < 2) continue;
      const seats = new Map();
      same.forEach((v, i) => v.cons.forEach((c) => {
        const k = norm(c.name);
        if (!seats.has(k)) seats.set(k, { name: c.name, no: c.no, w: [] });
        seats.get(k).w[i] = winnerOf(c).w;
      }));
      const rows = [...seats.values()].filter((r) => same.every((_, i) => r.w[i]));
      const changed = rows.filter((r) => new Set(r.w.map((w) => w[1])).size > 1);
      seatLists.push({ type, same, rows, changed });
      html += "<h2>Seat by seat: " + (type === "assembly" ? "assembly" : "Lok Sabha") + "</h2>" +
        '<p class="small muted">' + rows.length + " seats appear in all of these elections under the same name, and " + changed.length + " of them changed party. " +
        "Boundaries were redrawn in 1976 and 2008, so a matching name may not mean the same area.</p>" +
        '<label class="small"><input type="checkbox" id="onlych-' + type + '" checked> Only seats that changed party</label>' +
        '<div class="tablewrap" id="sbs-' + type + '"></div>';
    }
    box.innerHTML = html;
    for (const { type, same, rows, changed } of seatLists) {
      const cb = document.getElementById("onlych-" + type);
      const paint = () => {
        const list = (cb.checked ? changed : rows).slice().sort((a, b) => a.no - b.no);
        document.getElementById("sbs-" + type).innerHTML = list.length ? "<table><thead><tr><th>Seat</th>" + same.map((v) => "<th>" + esc(v.el.year) + "</th>").join("") + "</tr></thead><tbody>" +
          list.map((r) => "<tr><td>" + esc(r.name) + "</td>" + r.w.map((w) => '<td><span class="chip">' + dot(w[1]) + esc(w[1]) + '</span> <span class="small hide-sm">' + esc(w[0]) + "</span></td>").join("") + "</tr>").join("") +
          "</tbody></table>" : '<p class="muted">No seat changed party.</p>';
      };
      cb.onchange = paint;
      paint();
    }
  }
  draw();
}

// ---------- alliance addition ----------
// Adds the votes of the chosen parties in every seat, as if they had fielded one
// candidate, and finds the new winner. Every other candidate's votes stay the same.
function projectSeat(con, groupOf) {
  const real = con.candidates.filter((c) => c[1] !== "NOTA");
  const actual = real.find((c) => c[4]) || real.slice().sort((a, b) => (b[2] ?? -1) - (a[2] ?? -1))[0];
  const before = actual ? { label: actual[1], g: groupOf(actual[1]) } : null;
  // Uncontested seats and seats without vote counts keep their real winner.
  if (!actual || real.every((c) => c[2] == null)) return { before, after: before, flipped: false };
  const tally = new Map();
  real.forEach((c, i) => {
    const g = groupOf(c[1]);
    const key = g != null ? "g" + g : "c" + i;
    const t = tally.get(key) || { label: g != null ? null : c[1], g, v: 0 };
    t.v += c[2] || 0;
    tally.set(key, t);
  });
  const sorted = [...tally.values()].sort((a, b) => b.v - a.v);
  const top = sorted[0];
  const after = { label: top.label, g: top.g, v: top.v, margin: sorted[1] ? top.v - sorted[1].v : null };
  const same = before.g != null ? after.g === before.g : after.g == null && after.label === before.label;
  return { before, after, flipped: !same };
}

async function viewAlliance(params) {
  setNav("alliance");
  const idx = await loadIndex();
  const pickable = idx.elections.filter((e) => e.type !== "local");
  let id = params.get("e") && pickable.some((e) => e.id === params.get("e")) ? params.get("e")
    : pickable.filter((e) => e.type === "lok_sabha").sort((a, b) => b.year - a.year)[0].id;
  let st = params.get("s") || "";
  let groups = (params.get("g") || "").split(";").map((g) => g.split(",").filter(Boolean));
  let names = (params.get("n") || "").split(";");
  if (!groups.some((g) => g.length)) groups = [[]];
  $app.innerHTML =
    "<h1>Alliance addition</h1>" +
    '<div class="note"><b>A simple vote-addition projection, not a prediction.</b> It adds the votes the chosen parties really got in each seat, as if one joint candidate had received all of them, and keeps every other candidate\'s votes unchanged. ' +
    "Real alliances don't transfer votes perfectly: some voters switch to someone else or stay home, and partners split the seats between them.</div>" +
    '<div class="controls"><select id="ae">' +
    ["lok_sabha", "assembly"].map((t) => '<optgroup label="' + TYPE[t] + '">' + pickable.filter((e) => e.type === t)
      .sort((a, b) => b.year - a.year || (a.state || "").localeCompare(b.state || "")).map((e) =>
      '<option value="' + esc(e.id) + '"' + (e.id === id ? " selected" : "") + ">" + esc(e.title) + "</option>").join("") + "</optgroup>").join("") +
    '</select><select id="ast"></select></div>' +
    '<div id="groups"></div><div id="ares"></div>';
  let el = await loadElection(id);
  const save = () => history.replaceState(null, "", "#/alliance?e=" + enc(id) + (st ? "&s=" + enc(st) : "") +
    (groups.some((g) => g.length) ? "&g=" + groups.map((g) => g.map(enc).join(",")).join(";") + "&n=" + groups.map((_, i) => enc(names[i] || "")).join(";") : ""));

  function fillScope() {
    const sel = document.getElementById("ast");
    if (el.type !== "lok_sabha") { sel.style.display = "none"; st = ""; return; }
    sel.style.display = "";
    if (st && !el.by_state[st]) st = "";
    sel.innerHTML = '<option value="">All of India</option>' + Object.keys(el.by_state).sort().map((s) => "<option" + (s === st ? " selected" : "") + ">" + esc(s) + "</option>").join("");
  }
  const scopeSummary = () => (st ? el.by_state[st] : el.summary);
  const scopeCons = () => (st ? el.constituencies.filter((c) => c.state === st) : el.constituencies);

  function drawGroups() {
    const s = scopeSummary();
    const used = new Set(groups.flat());
    const avail = s.parties.filter((p) => p.party !== "IND" && !used.has(p.party)).sort((a, b) => (b.votes || 0) - (a.votes || 0));
    document.getElementById("groups").innerHTML = groups.map((g, i) =>
      '<div class="group" style="border-color:' + GROUP_COLORS[i] + '">' +
      '<input class="gname" data-i="' + i + '" value="' + esc(names[i] || "") + '" placeholder="Alliance ' + (i + 1) + ' (type a name)" maxlength="30">' +
      '<div class="chips">' + g.map((p) => {
        const x = s.parties.find((y) => y.party === p);
        return '<span class="chip">' + dot(p) + esc(p) + " " + (x ? pct(x.vote_share) : "not in this area") + ' <button class="x" data-i="' + i + '" data-p="' + esc(p) + '" aria-label="Remove ' + esc(p) + '">×</button></span>';
      }).join("") + "</div>" +
      '<select class="add" data-i="' + i + '"><option value="">Add a party…</option>' + avail.map((p) =>
        '<option value="' + esc(p.party) + '">' + esc(p.party) + " · " + pct(p.vote_share) + " · " + p.won + " won</option>").join("") + "</select>" +
      (groups.length > 1 ? ' <button class="rm" data-i="' + i + '">Remove</button>' : "") + "</div>").join("") +
      (groups.length < 3 ? '<p><button id="addg">Add another alliance</button></p>' : "");
    document.querySelectorAll(".add").forEach((sel) => sel.addEventListener("input", () => {
      if (sel.value) { groups[+sel.dataset.i].push(sel.value); changed(); }
    }));
    document.querySelectorAll(".x").forEach((b) => (b.onclick = () => {
      const g = groups[+b.dataset.i]; g.splice(g.indexOf(b.dataset.p), 1); changed();
    }));
    document.querySelectorAll(".rm").forEach((b) => (b.onclick = () => { groups.splice(+b.dataset.i, 1); names.splice(+b.dataset.i, 1); changed(); }));
    document.querySelectorAll(".gname").forEach((inp) => inp.addEventListener("change", () => { names[+inp.dataset.i] = inp.value.trim(); save(); drawResult(); }));
    const ag = document.getElementById("addg");
    if (ag) ag.onclick = () => { groups.push([]); changed(); };
  }
  function changed() { save(); drawGroups(); drawResult(); }

  function drawResult() {
    const box = document.getElementById("ares");
    const active = groups.map((g, i) => ({ i, parties: g })).filter((g) => g.parties.length >= 2);
    if (!active.length) { box.innerHTML = '<p class="muted">Add at least two parties to an alliance to see the result.</p>'; return; }
    const gname = (i) => names[i] || "Alliance " + (i + 1);
    const groupOf = (p) => { for (const g of active) if (g.parties.includes(p)) return g.i; return null; };
    const label = (x) => (x.g != null ? gname(x.g) : x.label);
    const colorOf = (x) => (x.g != null ? GROUP_COLORS[x.g] : color(x.label));
    const cons = scopeCons();
    const results = cons.map((c) => ({ c, ...projectSeat(c, groupOf) }));
    const s = scopeSummary();
    const groupShare = (g) => g.parties.reduce((n, p) => n + ((s.parties.find((x) => x.party === p) || {}).vote_share || 0), 0);
    function table(list) {
      const m = new Map();
      for (const r of list) for (const side of ["before", "after"]) {
        if (!r[side]) continue;
        const k = label(r[side]);
        const t = m.get(k) || { k, b: 0, a: 0, col: colorOf(r[side]) };
        t[side === "before" ? "b" : "a"]++;
        m.set(k, t);
      }
      const rows = [...m.values()].sort((x, y) => y.a - x.a || y.b - x.b);
      return '<div class="tablewrap"><table><thead><tr><th>Party or alliance</th><th class="n">Seats as voted</th><th class="n">With the alliance</th><th class="n">Change</th></tr></thead><tbody>' +
        rows.map((r) => "<tr><td>" + swatch(r.col) + "<b>" + esc(r.k) + '</b></td><td class="n">' + r.b + '</td><td class="n">' + r.a +
          '</td><td class="n">' + (r.a > r.b ? "+" : "") + (r.a - r.b || "") + "</td></tr>").join("") +
        '<tr><td class="muted">Total</td><td class="n muted">' + list.length + '</td><td class="n muted">' + list.length + "</td><td></td></tr></tbody></table></div>";
    }
    const flipped = results.filter((r) => r.flipped);
    const majority = Math.floor(cons.length / 2) + 1;
    let html = "<h2>Result" + (st ? " in " + esc(st) : el.type === "lok_sabha" ? ", all of India" : "") + "</h2>" +
      '<p class="small">' + active.map((g) => "<b>" + esc(gname(g.i)) + "</b> (" + g.parties.map(esc).join(" + ") + ") had " + groupShare(g).toFixed(2) + "% of the vote together").join("; ") +
      ". " + flipped.length + " of " + cons.length + " seats change hands. " + (st ? "" : "Majority mark: " + majority + ".") + "</p>" +
      '<p class="small muted">"Seats as voted" counts each alliance\'s parties together, so the change shows only what adding votes does.</p>' +
      table(results);
    if (el.type === "lok_sabha" && !st) {
      const byState = new Map();
      for (const r of results) { const a = byState.get(r.c.state) || []; a.push(r); byState.set(r.c.state, a); }
      const keepQs = "&g=" + groups.map((g) => g.map(enc).join(",")).join(";") + "&n=" + groups.map((_, i) => enc(names[i] || "")).join(";");
      html += "<h2>State by state</h2>" +
        '<div class="tablewrap"><table><thead><tr><th>State</th><th class="n">Seats</th>' + active.map((g) => '<th class="n">' + esc(gname(g.i)) + '<br><span class="small">as voted → with alliance</span></th>').join("") +
        '<th class="n">Seats that change</th></tr></thead><tbody>' +
        [...byState.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).map(([state, list]) => {
          const cells = active.map((g) => {
            const b = list.filter((r) => r.before && r.before.g === g.i).length, a = list.filter((r) => r.after && r.after.g === g.i).length;
            return '<td class="n">' + b + " → " + (a !== b ? "<b>" + a + "</b>" : a) + "</td>";
          }).join("");
          const f = list.filter((r) => r.flipped).length;
          return '<tr><td><a href="#/alliance?e=' + enc(id) + "&s=" + enc(state) + keepQs + '">' + esc(state) + '</a></td><td class="n">' + list.length + "</td>" + cells + '<td class="n">' + (f || "") + "</td></tr>";
        }).join("") + "</tbody></table></div>";
    } else if (el.type === "lok_sabha") {
      html += '<p class="small"><a href="#/alliance?e=' + enc(id) + "&g=" + groups.map((g) => g.map(enc).join(",")).join(";") + "&n=" + groups.map((_, i) => enc(names[i] || "")).join(";") + '">See this alliance across all of India</a></p>';
    }
    html += "<h2>Seats that change hands (" + flipped.length + ")</h2>" +
      (flipped.length ? '<div class="tablewrap"><table><thead><tr><th>Seat</th><th>Won as voted</th><th>With the alliance</th><th class="n">New margin</th></tr></thead><tbody>' +
        flipped.sort((a, b) => a.c.state.localeCompare(b.c.state) || a.c.no - b.c.no).map((r) =>
          '<tr><td><a href="#/e/' + enc(id) + "/c/" + enc(r.c.state) + "/" + r.c.no + "/" + enc(r.c.name) + '">' + esc(r.c.name) + "</a>" +
          (el.type === "lok_sabha" && !st ? '<div class="small muted">' + esc(r.c.state) + "</div>" : "") + "</td>" +
          '<td><span class="chip">' + dot(r.before.label) + esc(r.before.label) + "</span></td>" +
          '<td><span class="chip"><i style="background:' + colorOf(r.after) + '"></i>' + esc(label(r.after)) + '</span></td><td class="n">' + fmt(r.after.margin) + "</td></tr>").join("") +
        "</tbody></table></div>" : '<p class="muted">No seat changes hands.</p>');
    box.innerHTML = html;
  }

  document.getElementById("ae").addEventListener("input", async (e) => {
    id = e.target.value; el = await loadElection(id); groups = [[]]; names = [];
    fillScope(); save(); drawGroups(); drawResult();
  });
  document.getElementById("ast").addEventListener("input", (e) => {
    st = e.target.value; save(); drawGroups(); drawResult();
  });
  fillScope();
  groups = groups.map((g) => g.filter((p) => el.summary.parties.some((x) => x.party === p)));
  if (!groups.some((g) => g.length)) groups = [[]];
  drawGroups();
  drawResult();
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
  const [idx, gov, map] = await Promise.all([loadIndex(), loadGov(), loadMap()]);
  $app.innerHTML = "<h1>About the data</h1>" +
    "<p>Past results (Lok Sabha 1951 to 2024 and state assemblies 1951 to 2026) come from the Election Commission of India's statistical reports, " +
    'restructured in the open dataset <a href="https://github.com/sameerumralkar/india-lok-sabha-results">sameerumralkar/india-lok-sabha-results</a> (MIT licence). ' +
    "New results are read from ECI's counting-day pages at results.eci.gov.in by a scheduled scraper.</p>" +
    "<p><b>Local body elections</b> are covered for Kerala only, for 2015, 2020 and 2025: every grama, block and district panchayat, municipality and corporation. " +
    'They come from the Kerala State Election Commission\'s results portal, as collected in <a href="https://github.com/Farzzn/ElectionDataScapping">Farzzn/ElectionDataScapping</a> ' +
    'and archived with checksums in <a href="https://github.com/in-rolls/local_elections_kerala">in-rolls/local_elections_kerala</a> (MIT licence). They list each ward\'s winner, so they show seats but not vote share. ' +
    "Other states' local polls are run by each State Election Commission on its own site and in its own format, and are not added yet.</p>" +
    '<p><b>The map</b> colours each state by the party of its Chief Minister, from <a href="' + esc(gov.source.url) + '">' + esc(gov.source.name) + "</a>. " +
    'The alliance colours use the NDA and INDIA groupings on the same list. Boundaries are from <a href="' + esc(map.source.url) + '">' + esc(map.source.name) + "</a>, simplified for the web.</p>" +
    "<p><b>Vote share</b> is each party's votes over valid votes as ECI defines them, which leaves out NOTA. Newspapers often include NOTA in the base, so their figures run slightly lower.</p>" +
    "<p><b>Alliance addition</b> adds up the votes parties really got in each seat. It shows what simple arithmetic gives, not what a real alliance would have won.</p>" +
    "<p><b>Counting-day figures</b> are what Returning Officers enter while counting. ECI's final figures come later in Form-20 and its statistical report.</p>" +
    "<p><b>Not covered yet:</b> local body elections outside Kerala, and seven assembly elections whose ECI reports are scanned images: Arunachal Pradesh 2014, Bihar 2005, Gujarat 2007 and 2012, Haryana 2005, Himachal Pradesh 2007 and Jharkhand 2005.</p>" +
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
    else if (parts[0] === "e" && parts[2] === "b") await viewBody(parts[1], parts[3]);
    else if (parts[0] === "e") await viewElection(parts[1], params);
    else if (parts[0] === "s") await viewState(parts[1]);
    else if (parts[0] === "all") await viewList();
    else if (parts[0] === "compare") await viewCompare(params);
    else if (parts[0] === "alliance") await viewAlliance(params);
    else if (parts[0] === "upcoming") await viewUpcoming();
    else if (parts[0] === "about") await viewAbout();
    else await viewHome();
  } catch (e) {
    $app.innerHTML = '<p>Something went wrong loading this page: ' + esc(e.message) + '</p><p><a href="#/">Back to the map</a></p>' +
      (location.protocol === "file:" ? '<p class="note">Browsers block data files on pages opened straight from disk. Run <code>python -m http.server -d site</code> and open http://localhost:8000.</p>' : "");
  }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();
